import { MOVED_FROM_ATTRIBUTE } from "@workspace/voice-protocol";

import type { Step } from "./trial-edits.js";

/**
 * The step that has put the element on the page, by itself or in something
 * larger. An element of the site that was moved into something new stays one of
 * the site, and so does all that is in it.
 */
export function addedWith(
  element: Element | null,
  steps: readonly Step[],
): Step | null {
  let isMoved = false;
  for (let at = element; at && !isMoved; at = at.parentElement) {
    const about = steps.filter((step) => step.element === at);
    const added = about.find(({ kind }) => kind === "add");
    if (added) return added;
    isMoved = about.some(({ kind }) => kind === "move");
  }
  return null;
}

/** The elements of the site that were moved into something new. */
export function movedInto(root: Element, steps: readonly Step[]) {
  const moved = steps.flatMap(({ kind, element }) =>
    kind === "move" &&
    root.contains(element) &&
    !addedWith(element, steps) &&
    addedWith(element.parentElement, steps)
      ? [element]
      : [],
  );
  return [...new Set(moved)];
}

/**
 * The HTML of something new. An element of the site in it is only pointed at:
 * a copy would lose what it loads, and leave the first one where it was.
 */
export function writeHtml(root: Element, movedFrom: Map<Element, string>) {
  // In a document where nothing loads or runs.
  const inert = root.ownerDocument.implementation.createHTMLDocument("");
  const copy = inert.importNode(root, true);
  const copies = [...copy.querySelectorAll("*")];
  [...root.querySelectorAll("*")].forEach((element, index) => {
    const selector = movedFrom.get(element);
    if (selector === undefined) return;
    const stand = inert.createElementNS(
      element.namespaceURI,
      element.localName,
    );
    stand.setAttribute(MOVED_FROM_ATTRIBUTE, selector);
    copies[index]?.replaceWith(stand);
  });
  // Where something of it was taken out again, a mark is left.
  return copy.outerHTML.replaceAll(' style=""', "").replaceAll("<!---->", "");
}

/** The selectors of the elements of the site that such HTML points at. */
export function readMovedFrom(html: string) {
  if (!html.includes(MOVED_FROM_ATTRIBUTE)) return [];
  const parsed = new DOMParser().parseFromString(html, "text/html");
  return [...parsed.querySelectorAll(`[${MOVED_FROM_ATTRIBUTE}]`)].map(
    (stand) => stand.getAttribute(MOVED_FROM_ATTRIBUTE) ?? "",
  );
}
