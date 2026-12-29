import type { PictureBox as Box, PictureSize } from "@workspace/widget-core";

import type { Band } from "./capture.js";
import { around, clearAreas, withParents } from "./clear-areas.js";
import { clipTo, visibleBox } from "./visible-part.js";

/** Where all of it is at one moment, in the window that is scrolled this far. */
export type Placement = {
  scrollY: number;
  boxes: Map<Element, Box | null>;
  subject: Box | null;
};

export type Frame = {
  /** The part of the page on the pictures, or null for the window. */
  band: Band | null;
  size: PictureSize;
  /** What stays clear on the pictures. */
  areas: Box[];
};

const MARGIN = 24;
const MAX_HEIGHT = 12_000;

export const lower = (box: Box, by: number): Box => ({
  ...box,
  top: box.top + by,
});

/** Where these elements are now, and all they are in. */
export function readPlacement(
  changed: readonly Element[],
  subject: Element | null,
  view: Window,
): Placement {
  const all = new Set(changed.flatMap(withParents));
  return {
    scrollY: view.scrollY,
    boxes: new Map([...all].map((one) => [one, visibleBox(one)])),
    subject: subject && visibleBox(subject),
  };
}

/** The part of the page that holds the box, with some room around it. */
function bandAround(box: Box, page: Document, least: number): Band {
  const pageHeight = Math.max(
    page.documentElement.scrollHeight,
    page.body.scrollHeight,
  );
  const bottom = Math.min(pageHeight, box.top + box.height + MARGIN);
  const top = Math.max(0, Math.min(box.top - MARGIN, pageHeight - least));
  return { top, height: Math.min(MAX_HEIGHT, Math.max(least, bottom - top)) };
}

/**
 * Decides what the pictures before and after show: the window as it is, or a
 * part of the page when what changed is further away. What is fixed to the
 * window is only where it belongs on the first.
 */
export function frameFor(
  changed: readonly Element[],
  placements: readonly [Placement, Placement],
  { page, isFixed }: { page: Document; isFixed: boolean },
): Frame {
  const { innerWidth, innerHeight } = page.defaultView ?? window;
  const [before, after] = placements;
  const size = { width: innerWidth, height: innerHeight };
  const screen = { left: 0, top: 0, ...size };

  const areasIn = (isPage: boolean) =>
    clearAreas(changed, {
      window: size,
      boxesOf: (element) =>
        placements.flatMap(({ boxes, scrollY }) => {
          const box = boxes.get(element);
          return box ? [lower(box, isPage ? scrollY : 0)] : [];
        }),
    });
  const cut = (areas: readonly Box[], frame: Box) =>
    areas.flatMap((area) => clipTo(area, frame) ?? []);

  const inWindow = cut(areasIn(false), screen);
  const onPage = areasIn(true);
  const needed = around([
    ...onPage,
    ...(before.subject ? [lower(before.subject, before.scrollY)] : []),
  ]);
  const isOnScreen =
    before.scrollY === after.scrollY &&
    needed !== null &&
    needed.top >= after.scrollY &&
    needed.top + needed.height <= after.scrollY + innerHeight;
  if (!needed || isOnScreen || (isFixed && inWindow.length > 0)) {
    return { band: null, size, areas: inWindow };
  }
  const band = bandAround(needed, page, innerHeight);
  const bandSize = { width: innerWidth, height: band.height };
  return {
    band,
    size: bandSize,
    areas: cut(
      onPage.map((area) => lower(area, -band.top)),
      { left: 0, top: 0, ...bandSize },
    ),
  };
}
