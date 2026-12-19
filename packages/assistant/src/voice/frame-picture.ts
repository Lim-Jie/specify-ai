export type Size = { width: number; height: number };
export type Box = Size & { left: number; top: number };

/** Closer than this a button fills the frame and no longer says where it is. */
const MAX_SCALE = 0.5;
/** The room left around the element, which its outline is drawn in. */
const MARGIN = 10;

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

/** Where one axis of the picture starts, with `at` in the middle if it can be. */
function align(at: number, picture: number, frame: number) {
  if (picture <= frame) return (frame - picture) / 2;
  return clamp(frame / 2 - at, frame - picture, 0);
}

/**
 * Where to lay a picture of the page in a small frame, so that the whole
 * element shows with some of the page around it.
 */
export function framePicture(page: Size, element: Box | null, frame: Size) {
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
    (frame.width - MARGIN * 2) / Math.max(1, right - left),
    (frame.height - MARGIN * 2) / Math.max(1, bottom - top),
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
