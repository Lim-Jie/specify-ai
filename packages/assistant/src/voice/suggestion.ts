import type {
  ElementSelectionGeometry,
  PictureBox as Box,
  PictureSize,
} from "@workspace/widget-core";
import type { SuggestedChange } from "@workspace/voice-protocol";

import { captureWholePage, cutBand, wholeHeight } from "./capture.js";
import type { Band } from "./capture.js";
import { findScroller } from "./scrolling.js";
import type { Trials } from "./trials.js";

/** The page as it is and as it could be, with what makes the difference. */
export type Suggestion = {
  readonly changes: SuggestedChange[];
  /** The comments whose changes these were made on top of. */
  readonly madeOn: readonly string[];
  /** The part of the page on both pictures, and how large that is. */
  readonly band: Band;
  readonly size: PictureSize;
  readonly before: Promise<Blob | null>;
  readonly after: Promise<Blob | null>;
  /** Where on them something is different. */
  readonly focus: Box | null;
};

type SuggestionsInput = {
  container: ShadowRoot;
  trials: Trials;
  isPictureFocused: () => boolean;
};

const MARGIN = 24;
const SETTLE_MS = 150;
const LAZY_WAIT_MS = 2000;
/** After this long the site may have changed its own page. */
const STALE_AFTER_MS = 20_000;

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function boxInPage(element: Element): Box | null {
  const view = element.ownerDocument.defaultView;
  const box = element.getBoundingClientRect();
  if (!view || !element.isConnected || box.width === 0 || box.height === 0) {
    return null;
  }
  return {
    left: box.left + view.scrollX,
    top: box.top + view.scrollY,
    width: box.width,
    height: box.height,
  };
}

function around(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  return {
    left,
    top,
    width: Math.max(...boxes.map((box) => box.left + box.width)) - left,
    height: Math.max(...boxes.map((box) => box.top + box.height)) - top,
  };
}

/** What is on screen if that holds the box, else all the page it spans. */
function bandFor(box: Box | null, page: Document): Band {
  const view = page.defaultView ?? window;
  const pageHeight = wholeHeight(page);
  const height = Math.min(view.innerHeight, pageHeight);
  const screen = Math.min(view.scrollY, pageHeight - height);
  if (!box) return { top: screen, height };
  const top = box.top - MARGIN;
  const bottom = box.top + box.height + MARGIN;
  if (top >= screen && bottom <= screen + height) {
    return { top: screen, height };
  }
  const start = Math.max(0, Math.min(top, pageHeight - height));
  return {
    top: start,
    height: Math.max(height, Math.min(bottom, pageHeight) - start),
  };
}

/** A picture of the whole page needs what nobody has scrolled to yet. */
async function loadLazyImages(page: Document) {
  const lazy = [
    ...page.querySelectorAll<HTMLImageElement>("img[loading=lazy]"),
  ].filter((image) => !image.complete);
  if (lazy.length === 0) return;
  lazy.forEach((image) => (image.loading = "eager"));
  await Promise.race([
    Promise.all(lazy.map((image) => image.decode().catch(() => null))),
    wait(LAZY_WAIT_MS),
  ]);
}

/**
 * Makes the two pictures of a suggestion. The one of the page as it is comes
 * first, before anything is tried on it.
 */
export function createSuggestions({
  container,
  trials,
  isPictureFocused,
}: SuggestionsInput) {
  let original: {
    page: Document;
    version: number;
    at: number;
    scrollTop: number;
    picture: Promise<HTMLCanvasElement | null>;
  } | null = null;

  function keepOriginal(page: Document) {
    const { version } = trials;
    if (original?.page !== page || original.version !== version) {
      original = {
        page,
        version,
        at: performance.now(),
        scrollTop: findScroller(page).scrollTop,
        picture: loadLazyImages(page).then(() =>
          captureWholePage(page, container),
        ),
      };
    }
    return original.picture;
  }

  return {
    /** Settles once the page may be changed. */
    async prepare(page: Document) {
      const isOld = performance.now() - (original?.at ?? 0) > STALE_AFTER_MS;
      // What was scrolled to since may have been blank until then.
      const isElsewhere = original?.scrollTop !== findScroller(page).scrollTop;
      if ((isOld || isElsewhere) && trials.elements(page).length === 0) {
        original = null;
      }
      await keepOriginal(page);
    },
    /** Null when nothing is on show. `subject` is on the pictures too. */
    make(page: Document, subject: Element | null): Suggestion | null {
      const changes = trials.list(page);
      if (changes.length === 0) return null;
      const changed = trials.elements(page);
      const boxesOf = (hidden: "add" | "hide") =>
        changed.flatMap(({ element, kind }) => {
          const box = kind === hidden ? null : boxInPage(element);
          return box ? [box] : [];
        });
      const { before, about } = trials.onBase(() => ({
        before: boxesOf("add"),
        about: subject && boxInPage(subject),
      }));
      const after = boxesOf("hide");
      const focus = around([...before, ...after]);
      const shown = [focus, about].filter((box) => box !== null);
      const band = bandFor(around(shown), page);
      const width = page.defaultView?.innerWidth ?? window.innerWidth;
      const shade = isPictureFocused();
      const cut = async (
        picture: Promise<HTMLCanvasElement | null>,
        marked: readonly Box[],
      ) => {
        const canvas = await picture;
        return canvas && cutBand(canvas, width, band, { boxes: marked, shade });
      };
      return {
        band,
        size: { width, height: band.height },
        changes,
        madeOn: trials.saved.seen,
        before: cut(keepOriginal(page), before),
        after: cut(
          // What was just put in may still be loading its font.
          wait(SETTLE_MS).then(() => captureWholePage(page, container)),
          after,
        ),
        focus: focus && { ...focus, top: focus.top - band.top },
      };
    },
    /** Lets go of the picture, which is large. */
    forget() {
      original = null;
    },
  };
}

/** The selection as it sits on the pictures, which may show more than a window. */
export function selectionIn(
  { top, height }: Band,
  selection: ElementSelectionGeometry,
  scrollY: number,
): ElementSelectionGeometry {
  const shift = scrollY - top;
  return {
    ...selection,
    viewport: { ...selection.viewport, height },
    element: { ...selection.element, top: selection.element.top + shift },
    click: { ...selection.click, y: selection.click.y + shift },
  };
}
