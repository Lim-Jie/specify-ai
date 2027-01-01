import { TRIAL_STYLE_PROPERTIES } from "@workspace/voice-protocol";
import {
  cutText,
  hasPrivateName,
  hidePageSecrets,
  isInField,
  isMasked,
  MASKED,
} from "@workspace/widget-core";

import { labelOf } from "./element-summary.js";
import { readText, styleOf } from "./element-text.js";
import type { ElementRefs } from "./element-refs.js";
import { readLook } from "./trial-edits.js";
import { toHex } from "./colour.js";

const MAX_HTML_LENGTH = 3000;
const MAX_DEPTH = 4;
const MAX_THEME_COLOURS = 30;
const SHOWN_ATTRIBUTES = ["class", "role", "aria-label", "placeholder", "type"];
// They may say what is inside, which a private element keeps to itself.
const NAMING_ATTRIBUTES = new Set(["aria-label", "placeholder"]);
// What nearly every element has, so it says nothing about this one.
const USUAL_LOOKS = new Set([
  "none",
  "normal",
  "auto",
  "0px",
  "start",
  "nowrap",
]);
const PARENT_LOOKS = [
  "display",
  "flex-direction",
  "justify-content",
  "align-items",
  "gap",
  "grid-template-columns",
  "background-color",
] as const;

function describeLooks(
  element: Element,
  properties: readonly string[],
): string[] {
  return properties.flatMap((property) => {
    const value = readLook(element, property);
    return value && !USUAL_LOOKS.has(value) ? [`${property}: ${value}`] : [];
  });
}

/** What a person would not see as part of the page. */
const UNSEEN = "script, style, link, meta, noscript, template";

/** The HTML as a developer would sketch it, without anything private. */
function sketch(element: Element, refs: ElementRefs, depth: number): string {
  const tag = element.localName;
  const isPrivate = hasPrivateName(element);
  const attributes = SHOWN_ATTRIBUTES.flatMap((name) => {
    const value =
      isPrivate && NAMING_ATTRIBUTES.has(name)
        ? null
        : element.getAttribute(name);
    // Before it is cut: half a secret is found by nobody.
    const safe = value && hidePageSecrets(value, element);
    return safe ? [` ${name}="${cutText(safe, 200)}"`] : [];
  }).join("");
  const open = `<${tag} ref=${refs.refOf(element)}${attributes}>`;
  if (isMasked(element)) return `${open}${MASKED}</${tag}>`;
  // What a User typed is never read: a field may only show the input it holds.
  const isField = isInField(element);
  if (isField && !element.querySelector("input")) return `${open}</${tag}>`;
  if (tag === "svg") return `${open}…</svg>`;
  if (element.children.length === 0 || depth === 0) {
    return `${open}${readText(element)}</${tag}>`;
  }
  const inner = [...element.childNodes]
    .map((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const child = node as Element;
        return child.matches(UNSEEN) ? "" : sketch(child, refs, depth - 1);
      }
      return node.nodeType === Node.TEXT_NODE && !isField
        ? hidePageSecrets((node.nodeValue ?? "").trim(), element)
        : "";
    })
    .join("");
  return `${open}${inner}</${tag}>`;
}

function rulesOf(sheet: CSSStyleSheet) {
  try {
    return [...sheet.cssRules];
  } catch {
    // A stylesheet of another site can't be read.
    return [];
  }
}

/** The properties the rules set, also inside `@layer`, `@media` or `@supports`. */
function declaredNames(rules: CSSRule[]): string[] {
  // Not `instanceof`: the rules of a frame have their own classes.
  return rules.flatMap((rule) => [
    ...("style" in rule ? Array.from(rule.style as CSSStyleDeclaration) : []),
    ...("cssRules" in rule
      ? declaredNames([...(rule.cssRules as CSSRuleList)])
      : []),
  ]);
}

/** The colours the site gave a name, such as its brand colour. */
function readThemeColours(page: Document) {
  const root = styleOf(page.documentElement);
  const names = new Set(
    declaredNames([...page.styleSheets].flatMap(rulesOf)).filter((name) =>
      name.startsWith("--"),
    ),
  );
  const probe = page.createElement("i");
  probe.style.display = "none";
  page.body.append(probe);
  const colours: string[] = [];
  for (const name of names) {
    if (colours.length === MAX_THEME_COLOURS) break;
    const value = root.getPropertyValue(name).trim();
    probe.style.color = "";
    probe.style.color = value;
    if (!probe.style.color || value.startsWith("var(")) continue;
    const look = styleOf(probe).color;
    colours.push(`${name}: ${toHex(look) ?? look}`);
  }
  probe.remove();
  return colours;
}

/** One element up close, for the Developer to base a change on. */
export function inspectElement(element: Element, refs: ElementRefs) {
  const html = sketch(element, refs, MAX_DEPTH);
  const { width, height } = element.getBoundingClientRect();
  const parent = element.parentElement;
  const around = parent
    ? [
        `Parent ${refs.refOf(parent)} (${parent.localName}): ${describeLooks(parent, PARENT_LOOKS).join("; ")}`,
        `Inside the parent, in order: ${[...parent.children]
          .filter((child) => !child.matches(UNSEEN))
          .slice(0, 20)
          .map((child) => `${refs.refOf(child)} ${labelOf(child)}`)
          .join(", ")}`,
      ]
    : [];
  const theme = readThemeColours(element.ownerDocument);
  return {
    description: [
      cutText(html, MAX_HTML_LENGTH),
      `Size: ${Math.round(width)} by ${Math.round(height)} px`,
      `Looks: ${describeLooks(element, TRIAL_STYLE_PROPERTIES).join("; ")}`,
      ...around,
      ...(theme.length
        ? [`Colours the site has names for: ${theme.join("; ")}`]
        : []),
    ].join("\n"),
    truncated: html.length > MAX_HTML_LENGTH,
  };
}
