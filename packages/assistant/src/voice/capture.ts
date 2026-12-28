import { BLOCK_ATTRIBUTE } from "@workspace/widget-core";
import type { PictureBox as Box } from "@workspace/widget-core";
import { focusPicture } from "@workspace/widget/internal";
import { createContext, destroyContext, domToCanvas } from "modern-screenshot";
import type { Context } from "modern-screenshot";

import { createElement } from "../dom.js";
import { WIDGET_ATTRIBUTE } from "../host.js";
import { embedFonts } from "./fonts.js";

// The capture follows `captureViewportScreenshot` of `@workspace/widget`,
// which only knows the User's own document and cannot be given another.

const MEDIA_WAIT_TIMEOUT = 2000;
const FETCH_TIMEOUT = 8000;
const FULL_CAPTURE_TIMEOUT = 12_000;
// Safari refuses canvases above about 16.7 million pixels.
const MAX_CANVAS_PIXELS = 16_000_000;
// The API refuses a screenshot above 5 MB.
const MAX_BYTES = 4.8 * 1024 * 1024;
const MAX_WHOLE_HEIGHT = 12_000;

/** A band of the page over its whole width, in page coordinates. */
export type Band = { top: number; height: number };

function hasStyle(node: Node): node is HTMLElement {
  return "style" in node && "querySelectorAll" in node;
}

// The library draws the body moved up by the scroll, which would take the
// fixed elements along.
function reanchorFixedElements(cloned: Node, scrollX: number, scrollY: number) {
  if (!hasStyle(cloned)) return;
  for (const element of cloned.querySelectorAll<HTMLElement>("[style]")) {
    if (element.style.position !== "fixed") continue;
    element.style.transform =
      `translate(${scrollX}px, ${scrollY}px) ${element.style.transform}`.trim();
  }
}

/**
 * Holds each stuck element where it is with a plain offset: the library lays a
 * sticky header out at the top of the page, out of the picture. Nothing moves
 * on screen. Returns the function that undoes it.
 */
function freezeStickyElements(page: Document, view: Window) {
  const restore: (() => void)[] = [];
  for (const element of page.body.querySelectorAll<HTMLElement>("*")) {
    if (view.getComputedStyle(element).position !== "sticky") continue;
    const { position, top, bottom } = element.style;
    const stuckAt = element.getBoundingClientRect().top;
    Object.assign(element.style, {
      position: "relative",
      top: "0",
      bottom: "auto",
    });
    const offset = stuckAt - element.getBoundingClientRect().top;
    element.style.top = `${offset}px`;
    restore.push(() => Object.assign(element.style, { position, top, bottom }));
  }
  return () => restore.forEach((undo) => undo());
}

function pageBackground(page: Document, view: Window) {
  const color = [page.documentElement, page.body]
    .map((element) => view.getComputedStyle(element).backgroundColor)
    .find((value) => value !== "transparent" && value !== "rgba(0, 0, 0, 0)");
  return color ?? "#ffffff";
}

// The library writes into its sandbox before an empty one has loaded, which
// throws on recent Firefox versions, so it gets one that is ready.
async function createSandbox(container: ShadowRoot) {
  const sandbox = createElement("iframe", {
    attributes: {
      "aria-hidden": "true",
      tabindex: "-1",
      width: "0",
      height: "0",
      style: "position: fixed; visibility: hidden; border: 0;",
      srcdoc: '<!DOCTYPE html><meta charset="UTF-8"><title></title><body>',
    },
  });
  const loaded = new Promise((resolve) => {
    sandbox.addEventListener("load", resolve, { once: true });
  });
  container.appendChild(sandbox);
  await loaded;
  return sandbox;
}

/** How much of a page its picture can hold. */
export function wholeHeight(page: Document) {
  const height = Math.max(
    page.documentElement.scrollHeight,
    page.body.scrollHeight,
  );
  return Math.min(height, MAX_WHOLE_HEIGHT);
}

async function drawPage(
  page: Document,
  container: ShadowRoot,
  { fonts, whole }: { fonts: boolean; whole: boolean },
) {
  const view = page.defaultView;
  if (!view) return null;
  // First, so nothing moves between measuring the page and drawing it.
  const fontCss = fonts ? await embedFonts(page) : "";
  const { scrollX } = view;
  const scrollY = whole ? 0 : view.scrollY;
  const width = view.innerWidth;
  const height = whole ? wholeHeight(page) : view.innerHeight;
  const scale = Math.min(
    view.devicePixelRatio || 1,
    2,
    Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height)),
  );
  const { margin, backgroundColor } = view.getComputedStyle(page.body);
  const { offsetWidth: bodyWidth, offsetHeight: bodyHeight } = page.body;
  const sandbox = await createSandbox(container);
  // At the top of the page is where a picture of all of it wants them.
  const unfreeze = whole ? null : freezeStickyElements(page, view);
  let context: Context<HTMLElement> | undefined;
  try {
    context = await createContext(page.body, {
      width,
      height,
      scale,
      backgroundColor: pageBackground(page, view),
      timeout: MEDIA_WAIT_TIMEOUT,
      font: fontCss ? { cssText: fontCss } : false,
      // The library drops the body's margin and stretches it to the window,
      // which would move the page away from under the outline.
      style: {
        margin,
        backgroundColor,
        width: `${bodyWidth}px`,
        height: `${bodyHeight}px`,
        transform: `translate(${-scrollX}px, ${-scrollY}px)`,
      },
      features: { restoreScrollPosition: true },
      onCloneNode: (cloned) => reanchorFixedElements(cloned, scrollX, scrollY),
      filter: (node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return true;
        const element = node as Element;
        if (element.hasAttribute(WIDGET_ATTRIBUTE)) return false;
        if (element.hasAttribute(BLOCK_ATTRIBUTE)) return false;
        // A video without a picture yet can hang the capture.
        return !(
          element.tagName === "VIDEO" &&
          (element as HTMLVideoElement).readyState < 2
        );
      },
    });
    context.timeout = FETCH_TIMEOUT;
    context.sandbox = sandbox;
    return await domToCanvas(context);
  } finally {
    if (context) destroyContext(context);
    sandbox.remove();
    unfreeze?.();
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });
}

async function encode(canvas: HTMLCanvasElement) {
  for (const quality of [0.9, 0.75, 0.5]) {
    const blob = await toBlob(canvas, quality);
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  return null;
}

function withTimeout<T>(work: Promise<T>, timeoutMs: number) {
  return Promise.race([
    work,
    new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error("timed out")), timeoutMs);
    }),
  ]);
}

/** Tries twice: the site's fonts are the usual cause of a failure. */
async function drawWithFallback(
  page: Document,
  container: ShadowRoot,
  { whole }: { whole: boolean },
) {
  for (const fonts of [true, false]) {
    try {
      return await withTimeout(
        drawPage(page, container, { fonts, whole }),
        FULL_CAPTURE_TIMEOUT,
      );
    } catch (error) {
      console.warn("[specify] the screenshot failed:", error);
    }
  }
  return null;
}

type CaptureInput = {
  page: Document;
  /** What it is about, which gets corners. */
  element: Element | null;
  container: ShadowRoot;
  /** Whether all around the element goes dark and blurred. */
  shade: boolean;
};

/**
 * A picture of the window as `page` shows it, with the focus on `element`.
 * Null when it could not be made; never rejects.
 */
export async function capturePage({
  page,
  element,
  container,
  shade,
}: CaptureInput): Promise<Blob | null> {
  const view = page.defaultView;
  if (!view) return null;
  const boxes = element ? [element.getBoundingClientRect()] : [];
  const width = view.innerWidth;
  const canvas = await drawWithFallback(page, container, { whole: false });
  if (!canvas) return null;
  const scale = canvas.width / width;
  focusPicture(canvas, { boxes, scale, shade, corners: true });
  return encode(canvas);
}

/** The page from top to bottom, wherever it is scrolled. Never rejects. */
export function captureWholePage(page: Document, container: ShadowRoot) {
  return drawWithFallback(page, container, { whole: true });
}

/**
 * Cuts a band out of a picture of the whole page. Without corners: before and
 * after are compared, and lines on them would look like a part of the change.
 */
export async function cutBand(
  whole: HTMLCanvasElement,
  pageWidth: number,
  { top, height }: Band,
  { areas, shade }: { areas: readonly Box[]; shade: boolean },
) {
  const scale = whole.width / pageWidth;
  const canvas = createElement("canvas");
  canvas.width = whole.width;
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.drawImage(whole, 0, Math.round(-top * scale));
  focusPicture(canvas, {
    boxes: areas.map((area) => ({ ...area, top: area.top - top })),
    scale,
    shade,
    corners: false,
  });
  return encode(canvas);
}
