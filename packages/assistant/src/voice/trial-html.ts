import {
  MOVED_FROM_ATTRIBUTE,
  TRIAL_STYLE_PROPERTIES,
} from "@workspace/voice-protocol";

import { PageError } from "./rpc-reply.js";

const listed = (names: string) => names.trim().split(/\s+/);

const HTML_TAGS = new Set(
  listed(`
    div span p h1 h2 h3 h4 h5 h6 a button ul ol li strong em b i small br hr
    label input section article header footer nav main aside figure figcaption
    blockquote dl dt dd time sup sub table thead tbody tr th td`),
);
const SVG_TAGS = new Set(
  listed("svg g path circle ellipse rect line polyline polygon"),
);
const ATTRIBUTES = new Set(
  listed(`
    class role title placeholder value colspan rowspan aria-label aria-hidden
    viewBox width height d cx cy r rx ry x y x1 y1 x2 y2 points fill stroke
    stroke-width stroke-linecap stroke-linejoin stroke-dasharray fill-rule
    clip-rule`),
);
/** What is new is laid out from nothing, which takes more than a retouch. */
const STYLES = new Set<string>([
  ...TRIAL_STYLE_PROPERTIES,
  ...listed(`
    margin padding border border-top border-right border-bottom border-left
    background font-family flex flex-grow flex-shrink flex-basis flex-flow
    row-gap column-gap grid-template-rows grid-column grid-row justify-items
    justify-self align-content place-items min-width max-height overflow
    position top right bottom left z-index transform list-style vertical-align
    white-space aspect-ratio box-sizing`),
]);
const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_ELEMENTS = 200;

// `url(` would load a file, and an escape can spell it another way.
const LOADS_A_FILE = /url|image|src|\\/i;
// The only attributes allowed that take `url(`: a label never loads.
const PAINTS = new Set(["fill", "stroke"]);

const IMPORTANT = /\s*!\s*important$/i;

export function isSafeValue(value: string) {
  return !LOADS_A_FILE.test(value);
}

/** Without a class that writes out a value to load, such as Tailwind's `bg-[url(…)]`. */
function safeClasses(value: string) {
  return value
    .split(/\s+/)
    .filter((name) => !/[[(]/.test(name) || isSafeValue(name))
    .join(" ");
}

function copyStyles(from: Element, to: HTMLElement | SVGElement) {
  // Parsed into a list here, never applied as it came.
  for (const declaration of (from.getAttribute("style") ?? "").split(";")) {
    const at = declaration.indexOf(":");
    const name = declaration.slice(0, at).trim().toLowerCase();
    const value = declaration.slice(at + 1).trim();
    // It would follow the window instead of standing where it was put.
    const isLoose =
      name === "position" && !/^(relative|absolute)$/i.test(value);
    if (at > 0 && STYLES.has(name) && isSafeValue(value) && !isLoose) {
      to.style.setProperty(
        name,
        value.replace(IMPORTANT, ""),
        IMPORTANT.test(value) ? "important" : "",
      );
    }
  }
}

/**
 * Elements for `page`, made one by one from what is allowed in `html`. The
 * text is parsed in a document that runs and loads nothing, and nothing of it
 * is put on the page itself.
 */
export function buildTrialElements(html: string, page: Document) {
  // A script or style in front would go to the head, and not be missed.
  const parsed = new DOMParser().parseFromString(`<body>${html}`, "text/html");
  const refused = new Set<string>();
  let count = 0;

  function rebuild(node: Node): Node | null {
    if (node.nodeType === Node.TEXT_NODE) {
      return page.createTextNode(node.nodeValue ?? "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const source = node as Element;
    const movedFrom = source.getAttribute(MOVED_FROM_ATTRIBUTE);
    if (movedFrom !== null) {
      const stand = page.createElement("span");
      stand.setAttribute(MOVED_FROM_ATTRIBUTE, movedFrom);
      return stand;
    }
    const isSvg = source.namespaceURI === SVG_NS;
    const tag = source.localName;
    if (!(isSvg ? SVG_TAGS : HTML_TAGS).has(tag)) {
      refused.add(tag);
      return null;
    }
    count += 1;
    if (count > MAX_ELEMENTS) {
      throw new PageError(
        "invalid_params",
        `That is too much at once. Use at most ${MAX_ELEMENTS} elements.`,
      );
    }

    const element = isSvg
      ? page.createElementNS(SVG_NS, tag as "svg")
      : page.createElement(tag);
    for (const { name, value } of source.attributes) {
      if (ATTRIBUTES.has(name) && (!PAINTS.has(name) || isSafeValue(value))) {
        element.setAttribute(
          name,
          name === "class" ? safeClasses(value) : value,
        );
      }
    }
    copyStyles(source, element);
    // So the site's own styles for links reach it. It leads nowhere.
    if (tag === "a") element.setAttribute("href", "#");
    if (tag === "button") element.setAttribute("type", "button");
    for (const child of source.childNodes) {
      const copy = rebuild(child);
      if (copy) element.append(copy);
    }
    return element;
  }

  const elements = [...parsed.body.childNodes]
    .map(rebuild)
    .filter(
      (node): node is HTMLElement | SVGElement =>
        node?.nodeType === Node.ELEMENT_NODE,
    );
  if (elements.length === 0) {
    throw new PageError(
      "invalid_params",
      refused.size > 0
        ? `Nothing was added: ${[...refused].join(", ")} can't be used. Build it from ${[...HTML_TAGS].join(", ")} and inline svg.`
        : "Nothing was added: the HTML has no element in it.",
    );
  }
  return elements;
}
