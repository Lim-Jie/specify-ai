export type PictureSize = { width: number; height: number };
export type PictureBox = PictureSize & { left: number; top: number };

/** Closer than this a button fills the frame and no longer says where it is. */
const MAX_SCALE = 0.5;
/** The room left around the element, which its outline is drawn in. */
const MARGIN = 10;

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

/** A side the element takes up entirely has no page around it to show. */
const marginOf = (element: number, page: number) =>
  element < page - 1 ? MARGIN * 2 : 0;

/** Where one axis of the picture starts, with `at` in the middle if it can be. */
function align(at: number, picture: number, frame: number) {
  if (picture <= frame) return (frame - picture) / 2;
  return clamp(frame / 2 - at, frame - picture, 0);
}

/**
 * Where to lay a picture of the page in a small frame, so that the whole
 * element shows with some of the page around it.
 */
export function framePicture(
  page: PictureSize,
  element: PictureBox | null,
  frame: PictureSize,
) {
  const whole = Math.min(frame.width / page.width, frame.height / page.height);
  // The capture ends at the window, and so does what can be shown.
  const left = clamp(element?.left ?? 0, 0, page.width);
  const top = clamp(element?.top ?? 0, 0, page.height);
  const right = element
    ? clamp(element.left + element.width, left, page.width)
    : page.width;
  const bottom = element
    ? clamp(element.top + element.height, top, page.height)
    : page.height;
  const fitting = Math.min(
    (frame.width - marginOf(right - left, page.width)) /
      Math.max(1, right - left),
    (frame.height - marginOf(bottom - top, page.height)) /
      Math.max(1, bottom - top),
  );
  const scale = clamp(fitting, whole, Math.max(whole, MAX_SCALE));
  const width = page.width * scale;
  const height = page.height * scale;
  return {
    left: align(((left + right) / 2) * scale, width, frame.width),
    top: align(((top + bottom) / 2) * scale, height, frame.height),
    width,
    height,
  };
}
