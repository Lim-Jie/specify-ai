import { BLOCK_ATTRIBUTE, MASK_ATTRIBUTE } from "@workspace/widget-core";

import { WIDGET_ATTRIBUTE } from "../host.js";
import { styleOf } from "./element-text.js";

type Styled = HTMLElement | SVGElement;

const BLOCKED_PART = `[${BLOCK_ATTRIBUTE}]`;
const MASKED_PART = `[${MASK_ATTRIBUTE}]`;
const PRIVATE_PART = `${BLOCKED_PART}, ${MASKED_PART}`;
/** Their copy is of what is in them, which has no words here to star out. */
const REPLACED = /^(canvas|iframe|video)$/;
const ABOVE_ALL = "2147483647";

const isElement = (node: Node | null): node is Element =>
  node?.nodeType === Node.ELEMENT_NODE;

/** A dialog or a menu that the browser keeps over the page, whatever it is in. */
export function isInTopLayer(element: Element) {
  if (!element.matches("dialog, [popover]")) return false;
  return [":modal", ":popover-open"].some((state) => {
    try {
      return element.matches(state);
    } catch {
      // An older browser does not know the state.
      return false;
    }
  });
}

function parentOf(node: Node) {
  const { parentNode } = node;
  return parentNode && "host" in parentNode
    ? (parentNode as ShadowRoot).host
    : parentNode;
}

/** Whether it is, or is in, a private part, also out of a shadow root. */
function isPrivate(element: Element) {
  let at: Node | null = element;
  while (isElement(at) && !at.matches(PRIVATE_PART)) at = parentOf(at);
  return isElement(at);
}

/** Keeps the room of a private part and nothing of what is in it. */
function empty(copy: Styled, original: Element) {
  const { width, height } = original.getBoundingClientRect();
  copy.replaceChildren();
  for (const name of copy.getAttributeNames()) {
    if (name !== "style") copy.removeAttribute(name);
  }
  const { style } = copy;
  style.visibility = "hidden";
  if (styleOf(original).display !== "inline") return;
  // Without words in it, it would have no size.
  Object.assign(style, {
    display: "inline-block",
    width: `${width}px`,
    height: `${height}px`,
  });
}

function maskWords(copy: Element) {
  const stars = (text: string) => text.replace(/\S/g, "*");
  const words = copy.ownerDocument.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    words.currentNode.nodeValue = stars(words.currentNode.nodeValue ?? "");
  }
  for (const part of [copy, ...copy.querySelectorAll("*")]) {
    for (const name of ["value", "placeholder", "alt"]) {
      const value = part.getAttribute(name);
      if (value) part.setAttribute(name, stars(value));
    }
  }
}

/**
 * The offset of a copy. It has its old one under two names, and the browser
 * writes the second behind a new one of the first unless all of it is replaced.
 */
export const placeAt = (left: number, top: number) => ({
  insetBlock: "",
  insetInline: "",
  left: `${left}px`,
  top: `${top}px`,
  right: "auto",
  bottom: "auto",
});

/**
 * Moves what is in a box as far as the box is scrolled. With an offset and not
 * a transform, which a menu that is fixed to the window would go along with.
 */
function scrollCopy(copy: Styled, original: Element) {
  const { scrollLeft, scrollTop } = original;
  const isAnchor = styleOf(original).position !== "static";
  for (const child of [...copy.childNodes]) {
    let part = child;
    if (child.nodeType === Node.TEXT_NODE && child.nodeValue?.trim()) {
      part = copy.ownerDocument.createElement("span");
      child.replaceWith(part);
      part.appendChild(child);
    }
    if (!isElement(part)) continue;
    const { style } = part as Styled;
    const position = style.position || "static";
    if (position === "fixed" || (position === "absolute" && !isAnchor)) {
      continue;
    }
    const offset = (side: "left" | "top") =>
      position === "static" ? 0 : parseFloat(style[side]) || 0;
    Object.assign(style, {
      position: position === "absolute" ? position : "relative",
      ...placeAt(offset("left") - scrollLeft, offset("top") - scrollTop),
    });
  }
}

/** The library plays each video again to draw it, which takes far too long. */
function drawVideo(video: HTMLVideoElement) {
  const page = video.ownerDocument;
  const canvas = page.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const image = page.createElement("img");
  try {
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    image.src = canvas.toDataURL("image/jpeg");
  } catch {
    // It is of another site, and may be shown but not read.
    image.src = video.poster;
  }
  const looks = styleOf(video);
  for (const name of Array.from(looks)) {
    image.style.setProperty(name, looks.getPropertyValue(name));
  }
  return image;
}

function copyBackdrop(dialog: Element) {
  const page = dialog.ownerDocument;
  const looks = page.defaultView?.getComputedStyle(dialog, "::backdrop");
  const backdrop = page.createElement("div");
  Object.assign(backdrop.style, {
    position: "fixed",
    inset: "0",
    zIndex: ABOVE_ALL,
    background: looks?.background ?? "",
    opacity: looks?.opacity ?? "",
  });
  return backdrop;
}

/**
 * Puts right what the screenshot library gets wrong in its copy of a page: how
 * far each box is scrolled, what lies over the page, and what is private. It
 * is told of each part before it is copied and after.
 */
export function createPageCopy(body: HTMLElement) {
  const copies = new Map<Element, Styled>();
  const videos: HTMLVideoElement[] = [];
  const begun: Element[] = [body];
  let last: Node | null = null;

  /** Whether the library may copy this. */
  function takes(node: Node) {
    const parent = parentOf(node);
    if (isElement(parent) && parent.matches(BLOCKED_PART)) return false;
    if (!isElement(node)) return true;
    if (node.hasAttribute(WIDGET_ATTRIBUTE)) return false;
    if (REPLACED.test(node.localName) && isPrivate(node)) return false;
    if (node.localName === "video") {
      const video = node as HTMLVideoElement;
      if (video.readyState >= 2) videos.push(video);
      return false;
    }
    begun.push(node);
    return true;
  }

  function onCopied(copy: Node) {
    // Told twice for a frame, whose copy is that of the page in it.
    if (copy === last) return;
    last = copy;
    const original = begun.pop();
    if (original) copies.set(original, copy as Styled);
  }

  function placeVideo(video: HTMLVideoElement) {
    let next = video.nextElementSibling;
    while (next && !copies.has(next)) next = next.nextElementSibling;
    const parent = parentOf(video);
    const box = isElement(parent) ? copies.get(parent) : null;
    box?.insertBefore(drawVideo(video), (next && copies.get(next)) ?? null);
  }

  /** Moves what the browser keeps on top out of the boxes that would cut it. */
  function liftTopLayer(root: Styled) {
    const lifted = [...copies.keys()].filter(isInTopLayer).sort((a, b) => {
      const order = a.compareDocumentPosition(b);
      return order & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    for (const element of lifted) {
      const copy = copies.get(element);
      if (!copy) continue;
      copy.style.zIndex = ABOVE_ALL;
      // Not open in the copy, where it would be hidden for that.
      copy.removeAttribute("popover");
      root.append(copyBackdrop(element), copy);
    }
  }

  function finish(root: Styled) {
    for (const video of videos) placeVideo(video);
    for (const [original, copy] of copies) {
      if (original.matches(BLOCKED_PART)) empty(copy, original);
      // A picture has scroll bars that take room, and always say it is at the top.
      if (/auto|scroll/.test(copy.style.overflow)) {
        copy.style.overflow = "hidden";
      }
      const isPage = original === body.ownerDocument.scrollingElement;
      const isScrolled = original.scrollTop !== 0 || original.scrollLeft !== 0;
      if (isScrolled && !isPage) scrollCopy(copy, original);
    }
    // Asked of the copy itself, so nothing private hangs on the pairs above.
    root.querySelectorAll(BLOCKED_PART).forEach((part) => part.remove());
    for (const part of [root, ...root.querySelectorAll(MASKED_PART)]) {
      if (part.matches(MASKED_PART)) maskWords(part);
    }
    liftTopLayer(root);
  }

  return { takes, onCopied, finish };
}
