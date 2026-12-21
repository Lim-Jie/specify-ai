import type {
  PictureBox as Box,
  PictureSize as Size,
} from "@workspace/widget-core";
import { ARROW_ROOM } from "./pointer.js";

const GAP = 12;
/** The name of the element stands above it, or below one at the very top. */
const NAME_ROOM = 34;

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), Math.max(least, most));

/** Where a small box goes so that it stays in `frame` and off the subject. */
export function placeBeside(subject: Box, box: Size, frame: Size) {
  const right = subject.left + subject.width;
  const bottom = subject.top + subject.height;
  const isNameBelow = subject.top < NAME_ROOM;
  const left = clamp(subject.left, GAP, frame.width - box.width - GAP);
  const top = clamp(subject.top, GAP, frame.height - box.height - GAP);
  const places = [
    { left, top: bottom + (isNameBelow ? NAME_ROOM + ARROW_ROOM : GAP) },
    { left, top: subject.top - box.height - NAME_ROOM },
    { left: right + GAP, top },
    { left: subject.left - box.width - GAP, top },
  ];
  return (
    places.find(
      (place) =>
        place.left >= 0 &&
        place.top >= 0 &&
        place.left + box.width <= frame.width &&
        place.top + box.height <= frame.height,
    ) ?? {
      // No room beside it, so the corner it hides the least of.
      left: Math.max(0, frame.width - box.width - GAP),
      top: Math.max(0, frame.height - box.height - GAP),
    }
  );
}
