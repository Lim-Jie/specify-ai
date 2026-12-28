import type {
  ElementSelectionGeometry,
  PictureBox as Box,
  PictureSize,
} from "@workspace/widget-core";
import type { SuggestedChange } from "@workspace/voice-protocol";

import { drawWithFallback, encodePair } from "./capture.js";
import type { Band } from "./capture.js";
import { around } from "./clear-areas.js";
import { frameFor, lower, readPlacement } from "./picture-frame.js";
import type { Frame } from "./picture-frame.js";
import { holdScroll } from "./scrolling.js";
import type { Trials } from "./trials.js";
import {
  bringIntoPanels,
  clipTo,
  isOnWindow,
  visibleBox,
} from "./visible-part.js";

/** The page as it is and as it could be, with what makes the difference. */
export type Suggestion = {
  readonly changes: SuggestedChange[];
  /** The comments whose changes these were made on top of. */
  readonly madeOn: readonly string[];
  /** The part of the page on both pictures, or null for the window. */
  readonly band: Band | null;
  readonly size: PictureSize;
  /** Null, both of them, when the change cannot be seen on a picture. */
  readonly before: Promise<Blob | null>;
  readonly after: Promise<Blob | null>;
  /** What stays clear on them, which holds all that is different. */
  readonly focus: Box | null;
  /** Reads the page as it is on the picture before. */
  readonly onBefore: <T>(read: () => T) => T;
};

type Pair = { before: Blob; after: Blob };

type SuggestionsInput = {
  container: ShadowRoot;
  trials: Trials;
  isPictureFocused: () => boolean;
};

const SETTLE_MS = 150;
const LAZY_WAIT_MS = 2000;

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Images that are on the picture and that nobody has scrolled to yet. */
function lazyImagesOn(page: Document, { band, size }: Frame) {
  const scrollY = page.defaultView?.scrollY ?? 0;
  return [
    ...page.querySelectorAll<HTMLImageElement>("img[loading=lazy]"),
  ].filter((image) => {
    const box = image.complete ? null : visibleBox(image);
    const at = box && lower(box, band ? scrollY - band.top : 0);
    return at && clipTo(at, { left: 0, top: 0, ...size });
  });
}

async function load(images: readonly HTMLImageElement[]) {
  if (images.length === 0) return;
  images.forEach((image) => (image.loading = "eager"));
  await Promise.race([
    Promise.all(images.map((image) => image.decode().catch(() => null))),
    wait(LAZY_WAIT_MS),
  ]);
}

/** Half way through, what fades in would be on neither picture. */
function finishAnimations(elements: readonly Element[]) {
  for (const element of elements) {
    for (const animation of element.getAnimations({ subtree: true })) {
      const end = animation.effect?.getComputedTiming().endTime;
      const isFinite = typeof end === "number" && Number.isFinite(end);
      if (isFinite && animation.playbackRate > 0) animation.finish();
    }
  }
}

function read<T>(pose: () => () => void, look: () => T) {
  const undo = pose();
  try {
    return look();
  } finally {
    undo();
  }
}

/** Makes the two pictures of a suggestion: the page without it and with it. */
export function createSuggestions({
  container,
  trials,
  isPictureFocused,
}: SuggestionsInput) {
  /** The last ones, which are drawn only once for what is on them. */
  let last: { of: readonly unknown[]; pictures: Promise<Pair | null> } | null =
    null;

  /**
   * Finds how far the boxes around these elements have to be scrolled to show
   * them, and answers how to scroll there. Where all of it is hidden, that is
   * where it was.
   */
  function aim(changed: readonly Element[], subject: Element | null) {
    const scrollBack = holdScroll(changed);
    const left = changed.filter((one) => one.getClientRects().length > 0);
    const bring = (elements: readonly Element[]) => {
      bringIntoPanels(elements, subject);
      return holdScroll(changed);
    };
    const place =
      left.length > 0 ? bring(left) : trials.onBase(() => bring(changed));
    scrollBack();
    return place;
  }

  return {
    /** Null when nothing is on show. `subject` is on the pictures too. */
    make(page: Document, subject: Element | null): Suggestion | null {
      const changes = trials.list(page);
      if (changes.length === 0) return null;
      const { revision } = trials;
      const view = page.defaultView ?? window;
      const changed = trials
        .elements(page)
        .flatMap(({ element }) => (element.isConnected ? [element] : []));
      const place = aim(changed, subject);

      function asAfter() {
        const scrollBack = holdScroll(changed);
        place();
        finishAnimations(changed);
        return scrollBack;
      }

      function asBefore() {
        const putBack = trials.takeOff();
        const scrollBack = asAfter();
        return () => {
          scrollBack();
          putBack();
          finishAnimations(changed);
        };
      }

      const measure = () => readPlacement(changed, subject, view);
      const frame = frameFor(
        changed,
        [read(asBefore, measure), read(asAfter, measure)],
        { page, isFixed: changed.some(isOnWindow) },
      );
      const { band, size, areas } = frame;
      const focus = around(areas);
      const madeOn = trials.saved.seen;
      const shade = isPictureFocused();

      async function draw() {
        if (!focus) return null;
        await load(read(asAfter, () => lazyImagesOn(page, frame)));
        // What was just put in may still be loading its font.
        await wait(SETTLE_MS);
        const poses = [asBefore, asAfter];
        // Something else is tried by now, and gets pictures of its own.
        const isOutdated = () => trials.revision !== revision;
        const pictures = isOutdated()
          ? null
          : await drawWithFallback({ page, container, band, poses });
        if (!pictures || isOutdated()) return null;
        return encodePair(pictures, size.width, { areas, focus, shade });
      }

      const of = [
        page,
        revision,
        shade,
        JSON.stringify([changes, madeOn, frame]),
      ];
      if (!last?.of.every((one, index) => one === of[index])) {
        const pictures = draw().catch((error: unknown) => {
          console.warn("[specify] the pictures could not be made:", error);
          return null;
        });
        last = { of, pictures };
      }
      const { pictures } = last;
      return {
        band,
        size,
        changes,
        madeOn,
        before: pictures.then((pair) => pair?.before ?? null),
        after: pictures.then((pair) => pair?.after ?? null),
        focus,
        onBefore: (look) => read(asBefore, look),
      };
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
