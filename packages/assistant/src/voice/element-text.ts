// How the assistant reads the text and the names on a page, without the secrets
// of its address. What is private is decided in `@workspace/widget-core`.

import {
  BLOCK_ATTRIBUTE,
  FIELDS,
  hasPrivateName,
  hidePageSecrets,
  isInField,
  isMasked,
  MASK_ATTRIBUTE,
  MASKED,
} from "@workspace/widget-core";

const SKIPPED = [
  "script",
  "style",
  "noscript",
  "template",
  "link",
  "meta",
  // The development overlay of Next.js.
  "nextjs-portal",
  "[data-specify-widget]",
  `[${BLOCK_ATTRIBUTE}]`,
].join(",");

/** What a box with nothing of its own is there for, such as the link in a list item. */
export function coreOf(element: Element): Element {
  const [only, ...others] = element.children;
  const isBox = element.matches("div, li, span, p, ul, ol, section, article");
  if (!only || others.length > 0 || !isBox || hasOwnText(element)) {
    return element;
  }
  return coreOf(only);
}

/** `clipped`: hidden in a box of a pixel, such as text for screen readers only. */
export type Visibility =
  | "shown"
  | "faded"
  | "self-hidden"
  | "clipped"
  | "hidden";

/** How much of an element a person looking at the page can see. */
export function visibilityOf(
  element: Element,
  style: CSSStyleDeclaration,
): Visibility {
  if (element.matches(SKIPPED) || style.display === "none") return "hidden";
  // Has no box of its own, which the checks below would take for hidden.
  if (style.display === "contents") return "self-hidden";
  // Catches the content of a closed `<details>`.
  if ("checkVisibility" in element && !element.checkVisibility()) {
    return "hidden";
  }
  const { width, height } = element.getBoundingClientRect();
  if (width <= 1 || height <= 1) {
    // Clipped to nothing: a closed accordion, or text for screen readers only.
    return style.overflow === "visible" || style.overflow === ""
      ? "self-hidden"
      : "clipped";
  }
  if (style.visibility === "hidden" || style.visibility === "collapse") {
    return "self-hidden";
  }
  // Often a part revealed on scroll, so it is told rather than left out.
  return style.opacity === "0" ? "faded" : "shown";
}

export function styleOf(element: Element): CSSStyleDeclaration {
  const view = element.ownerDocument.defaultView ?? window;
  return view.getComputedStyle(element);
}

export function isInline(style: CSSStyleDeclaration) {
  return style.display.startsWith("inline");
}

type ReadOptions = {
  /** Only the part on its own lines. */
  inlineOnly?: boolean;
  /** With what is clipped out of sight, which screen readers still read. */
  withClipped?: boolean;
};

function collect(node: Node, parts: string[], options: ReadOptions) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      parts.push(child.nodeValue ?? "");
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      collectElement(child as Element, parts, options);
    }
  }
}

function collectElement(
  element: Element,
  parts: string[],
  options: ReadOptions,
) {
  if (element.matches(FIELDS)) return;
  const style = styleOf(element);
  const visibility = visibilityOf(element, style);
  const isOutOfSight =
    visibility === "hidden" ||
    (visibility === "clipped" && !options.withClipped);
  if (isOutOfSight || element.tagName === "svg") return;
  const inline = isInline(style);
  if (!inline) parts.push(" ");
  if (options.inlineOnly && !inline && style.display !== "contents") return;
  if (element.hasAttribute(MASK_ATTRIBUTE)) parts.push(MASKED);
  else if (visibility !== "self-hidden" || style.display === "contents") {
    collect(element, parts, options);
  }
  if (!inline) parts.push(" ");
}

function squash(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

/** The visible text of an element, or only the part on its own lines. */
export function readText(element: Element, options: ReadOptions = {}) {
  if (isInField(element)) return "";
  if (isMasked(element)) return MASKED;
  const parts: string[] = [];
  collect(element, parts, options);
  return hidePageSecrets(squash(parts.join("")), element);
}

/** Whether the element holds text itself, not only in its children. */
export function hasOwnText(element: Element) {
  return [...element.childNodes].some(
    (node) =>
      node.nodeType === Node.TEXT_NODE && (node.nodeValue ?? "").trim() !== "",
  );
}

function readAttribute(element: Element, names: string[]) {
  if (hasPrivateName(element)) return "";
  for (const name of names) {
    const value = squash(element.getAttribute(name) ?? "");
    if (value) return hidePageSecrets(value, element);
  }
  return "";
}

function labelledBy(element: Element) {
  const ids = (element.getAttribute("aria-labelledby") ?? "").split(/\s+/);
  return squash(
    ids
      .map((id) => (id ? element.ownerDocument.getElementById(id) : null))
      .map((label) => (label ? readText(label) : ""))
      .join(" "),
  );
}

function fileName(element: Element) {
  if (hasPrivateName(element)) return "";
  const path = (element.getAttribute("src") ?? "").split(/[?#]/)[0];
  const name = path?.startsWith("data:") ? "" : path?.split("/").pop();
  return hidePageSecrets(name ?? "", element);
}

/** The text of the first `<label>` of a field or a button. */
function readLabel(element: Element) {
  const labels =
    "labels" in element ? (element.labels as NodeList | null) : null;
  return labels?.[0] ? readText(labels[0] as Element) : "";
}

/** What a field is called, never what is in it. */
export function readFieldName(element: Element) {
  if (isMasked(element)) return MASKED;
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label"]) ||
    readLabel(element) ||
    readAttribute(element, ["placeholder", "title", "name"])
  );
}

function readAlternative(element: Element) {
  const title = hasPrivateName(element)
    ? ""
    : (element.querySelector("title")?.textContent ?? "");
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label", "alt", "value", "title"]) ||
    hidePageSecrets(squash(title), element)
  );
}

/** The name of an image, video or frame, and of a button made with an input. */
export function readMediaName(element: Element) {
  if (isMasked(element)) return MASKED;
  return readAlternative(element) || fileName(element);
}

/** The name of a link, button or heading. */
export function readName(element: Element) {
  if (isMasked(element)) return MASKED;
  const image = element.querySelector("img[alt], svg");
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label"]) ||
    readText(element) ||
    // An icon button, named for screen readers only.
    readText(element, { withClipped: true }) ||
    (image ? readAlternative(image) : "") ||
    // A checkbox or switch made of a button, named by the label beside it.
    readLabel(element) ||
    readAttribute(element, ["title"])
  );
}

/** The name a landmark or group carries, if its author gave it one. */
export function readGroupName(element: Element) {
  if (isMasked(element)) return "";
  return labelledBy(element) || readAttribute(element, ["aria-label"]);
}
