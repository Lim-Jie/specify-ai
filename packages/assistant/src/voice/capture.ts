import type { PictureBox as Box } from "@workspace/widget-core";
import { focusPicture } from "@workspace/widget/internal";
import { createContext, destroyContext, domToCanvas } from "modern-screenshot";
import type { Context } from "modern-screenshot";

import { createElement } from "../dom.js";
import { embedFonts } from "./fonts.js";
import { createPageCopy, placeAt } from "./page-copy.js";

// The capture follows `captureViewportScreenshot` of `@workspace/widget`,
// which only knows the User's own document and cannot be given another.

const MEDIA_WAIT_TIMEOUT = 2000;
const FETCH_TIMEOUT = 8000;
const FULL_CAPTURE_TIMEOUT = 12_000;
// Safari refuses canvases above about 16.7 million pixels.
const MAX_CANVAS_PIXELS = 16_000_000;
// The API refuses a screenshot above 5 MB.
const MAX_BYTES = 4.8 * 1024 * 1024;

/** A band of the page over its whole width, in page coordinates. */
export type Band = { top: number; height: number };

type Shot = {
  page: Document;
  container: ShadowRoot;
  /** The part of the page on it, or null for the window as it is. */
  band: Band | null;
};

/**
 * Brings the page into the state to take a picture of, and answers how to undo
 * that. No frame is drawn in between, so nobody sees it.
 */
type Pose = () => () => void;

/** Whether an element is stuck to a box inside the page, not to the window. */
function isInPanel(element: Element, view: Window) {
  const { body } = element.ownerDocument;
  for (let box = element.parentElement; box; box = box.parentElement) {
    if (box === body) return false;
    if (view.getComputedStyle(box).overflowY !== "visible") return true;
  }
  return false;
}

/**
 * Holds each stuck element where it is with a plain offset: the library lays a
 * sticky header out at the top of the page, out of the picture. Nothing moves
 * on screen. Returns the function that undoes it.
 */
function freezeStickyElements(page: Document, view: Window, isWindow: boolean) {
  const restore: (() => void)[] = [];
  for (const element of page.body.querySelectorAll<HTMLElement>("*")) {
    if (view.getComputedStyle(element).position !== "sticky") continue;
    // At the top of the page is where a picture of more than the window has it.
    if (!isWindow && !isInPanel(element, view)) continue;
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

/** How the copy of the body is laid out, for the picture to begin where it should. */
function bodyStyle(page: Document, view: Window, band: Band | null) {
  const { margin, backgroundColor } = view.getComputedStyle(page.body);
  const { overflow } = view.getComputedStyle(page.documentElement);
  const { offsetWidth, offsetHeight } = page.body;
  return {
    // The library drops the margin and stretches the body to the window, which
    // would move the page away from under the outline.
    margin,
    backgroundColor,
    width: `${offsetWidth}px`,
    height: `${offsetHeight}px`,
    // The window has taken over how the body cuts off what does not fit.
    ...(overflow === "visible" && { overflow }),
    // An offset leaves what is fixed to the window where it is. A transform
    // takes it along, to the top of the page.
    ...(band
      ? { transform: `translate(${-view.scrollX}px, ${-band.top}px)` }
      : {
          position: "relative",
          ...placeAt(-view.scrollX, -view.scrollY),
        }),
  };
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

async function drawPage(
  { page, container, band }: Shot,
  pose: Pose,
  fontCss: string,
) {
  const view = page.defaultView;
  if (!view) throw new Error("The page is gone.");
  const width = view.innerWidth;
  const height = band?.height ?? view.innerHeight;
  const scale = Math.min(
    view.devicePixelRatio || 1,
    2,
    Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height)),
  );
  const sandbox = await createSandbox(container);
  const copy = createPageCopy(page.body);
  const undo: (() => void)[] = [];
  const restore = () => {
    for (const step of undo.splice(0).reverse()) step();
  };
  let context: Context<HTMLElement> | undefined;
  try {
    context = await createContext(page.body, {
      width,
      height,
      scale,
      timeout: MEDIA_WAIT_TIMEOUT,
      font: fontCss ? { cssText: fontCss } : false,
      filter: copy.takes,
      onCloneEachNode: copy.onCopied,
      onCloneNode(root) {
        if (undo.length === 0) {
          throw new Error("The page was given back early.");
        }
        copy.finish(root as HTMLElement);
        restore();
      },
    });
    context.timeout = FETCH_TIMEOUT;
    context.sandbox = sandbox;
    // The library waits for nothing while it copies the page. If it ever does,
    // the page is given back before the next frame and this attempt fails.
    const late = setTimeout(restore);
    undo.push(() => clearTimeout(late));
    undo.push(pose());
    undo.push(freezeStickyElements(page, view, band === null));
    context.backgroundColor = pageBackground(page, view);
    context.style = bodyStyle(page, view, band);
    return await domToCanvas(context);
  } finally {
    restore();
    if (context) destroyContext(context);
    sandbox.remove();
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

async function drawAll(
  shot: Shot,
  poses: readonly Pose[],
  { fonts }: { fonts: boolean },
) {
  // First, so nothing moves between measuring the page and drawing it.
  const fontCss = fonts ? await embedFonts(shot.page) : "";
  const pictures: HTMLCanvasElement[] = [];
  for (const pose of poses) {
    pictures.push(await drawPage(shot, pose, fontCss));
  }
  return pictures;
}

/**
 * A picture of the page in each pose, all of them or null. Tries twice: the
 * site's fonts are the usual cause of a failure. Never rejects.
 */
export async function drawWithFallback({
  poses,
  ...shot
}: Shot & { poses: readonly Pose[] }) {
  for (const fonts of [true, false]) {
    try {
      return await withTimeout(
        drawAll(shot, poses, { fonts }),
        FULL_CAPTURE_TIMEOUT * poses.length,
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
  const asItIs = () => () => undefined;
  const [canvas] =
    (await drawWithFallback({
      page,
      container,
      band: null,
      poses: [asItIs],
    })) ?? [];
  if (!canvas) return null;
  const scale = canvas.width / view.innerWidth;
  focusPicture(canvas, { boxes, scale, shade, corners: true });
  return encode(canvas);
}

/**
 * Whether two pictures are the same all over the box, which is in the pixels of
 * the page. Then neither shows what makes the difference.
 */
function isSame(
  one: HTMLCanvasElement,
  other: HTMLCanvasElement,
  { box, scale }: { box: Box; scale: number },
) {
  const { left, top, width, height } = box;
  const canvas = createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return false;
  const at = [-Math.round(left * scale), -Math.round(top * scale)] as const;
  pen.drawImage(one, ...at);
  pen.globalCompositeOperation = "difference";
  pen.drawImage(other, ...at);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  // Every fourth value says how opaque it is, which all of it is.
  return data.every((value, index) => index % 4 === 3 || value === 0);
}

type FocusInput = { areas: readonly Box[]; focus: Box; shade: boolean };

/**
 * Makes files of the pictures before and after. Without corners: the two are
 * compared, and lines on them would look like a part of the change. Null when
 * the change cannot be seen on them.
 */
export async function encodePair(
  [before, after]: readonly HTMLCanvasElement[],
  pageWidth: number,
  { areas, focus, shade }: FocusInput,
) {
  if (!before || !after) return null;
  const scale = before.width / pageWidth;
  if (isSame(before, after, { box: focus, scale })) return null;
  for (const canvas of [before, after]) {
    focusPicture(canvas, { boxes: [...areas], scale, shade, corners: false });
  }
  const files = [await encode(before), await encode(after)] as const;
  return files[0] && files[1] ? { before: files[0], after: files[1] } : null;
}
