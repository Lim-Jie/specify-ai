// The only place page text is read, so the masking rules hold everywhere.

/** Set by the site: nothing inside is ever read or captured. */
export const BLOCK_ATTRIBUTE = "data-specify-block";
/** Set by the site: the text inside is private. */
export const MASK_ATTRIBUTE = "data-specify-mask";
export const MASKED = "[masked]";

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

// What a User typed is never read, whatever the field.
export const FIELDS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const PRIVATE = `[${MASK_ATTRIBUTE}], [${BLOCK_ATTRIBUTE}]`;

/** What a box with nothing of its own is there for, such as the link in a list item. */
export function coreOf(element: Element): Element {
  const [only, ...others] = element.children;
  const isBox = element.matches("div, li, span, p, ul, ol, section, article");
  if (!only || others.length > 0 || !isBox || hasOwnText(element)) {
    return element;
  }
  return coreOf(only);
}

export function isMasked(element: Element) {
  return element.closest(PRIVATE) !== null;
}

/** Whether the element is a field or sits in one, such as a paragraph of an editor. */
export function isInField(element: Element) {
  return element.closest(FIELDS) !== null;
}

/** Whether the raw text of an element holds something that must not leave the page. */
export function holdsPrivateText(element: Element) {
  const selector = `${PRIVATE}, ${FIELDS}`;
  return (
    element.closest(selector) !== null ||
    element.querySelector(selector) !== null
  );
}

export type Visibility = "shown" | "faded" | "self-hidden" | "hidden";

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
      : "hidden";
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

function collect(node: Node, parts: string[], inlineOnly: boolean) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      parts.push(child.nodeValue ?? "");
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      collectElement(child as Element, parts, inlineOnly);
    }
  }
}

function collectElement(
  element: Element,
  parts: string[],
  inlineOnly: boolean,
) {
  if (element.matches(FIELDS)) return;
  const style = styleOf(element);
  const visibility = visibilityOf(element, style);
  if (visibility === "hidden" || element.tagName === "svg") return;
  const inline = isInline(style);
  if (!inline) parts.push(" ");
  if (inlineOnly && !inline && style.display !== "contents") return;
  if (element.hasAttribute(MASK_ATTRIBUTE)) parts.push(MASKED);
  else if (visibility !== "self-hidden" || style.display === "contents") {
    collect(element, parts, inlineOnly);
  }
  if (!inline) parts.push(" ");
}

function squash(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

/** The visible text of an element, or only the part on its own lines. */
export function readText(element: Element, { inlineOnly = false } = {}) {
  if (isInField(element)) return "";
  if (isMasked(element)) return MASKED;
  const parts: string[] = [];
  collect(element, parts, inlineOnly);
  return squash(parts.join(""));
}

/** Whether the element holds text itself, not only in its children. */
export function hasOwnText(element: Element) {
  return [...element.childNodes].some(
    (node) =>
      node.nodeType === Node.TEXT_NODE && (node.nodeValue ?? "").trim() !== "",
  );
}

function readAttribute(element: Element, names: string[]) {
  for (const name of names) {
    const value = squash(element.getAttribute(name) ?? "");
    if (value) return value;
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
  const path = (element.getAttribute("src") ?? "").split(/[?#]/)[0];
  const name = path?.startsWith("data:") ? "" : path?.split("/").pop();
  return name ?? "";
}

/** What a field is called, never what is in it. */
export function readFieldName(element: Element) {
  if (isMasked(element)) return MASKED;
  const labels =
    "labels" in element ? (element.labels as NodeList | null) : null;
  const label = labels?.[0] ? readText(labels[0] as Element) : "";
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label"]) ||
    label ||
    readAttribute(element, ["placeholder", "title", "name"])
  );
}

function readAlternative(element: Element) {
  const title = element.querySelector("title")?.textContent ?? "";
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label", "alt", "value", "title"]) ||
    squash(title)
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
  const isPrivate = image?.closest(PRIVATE);
  return (
    labelledBy(element) ||
    readAttribute(element, ["aria-label"]) ||
    readText(element) ||
    (image && !isPrivate ? readAlternative(image) : "") ||
    readAttribute(element, ["title"])
  );
}

/** The name a landmark or group carries, if its author gave it one. */
export function readGroupName(element: Element) {
  if (isMasked(element)) return "";
  return labelledBy(element) || readAttribute(element, ["aria-label"]);
}
