import type { PictureBox } from "@workspace/widget-core";

/** Room kept clear around the element, inside its corners. */
const PADDING = 4;
const CORNER_LENGTH = 16;
const CORNER_WIDTH = 3;
/** The corners stand this far outside the clear part. */
const CORNER_GAP = 2;
/** From the element to the outside of its corners. */
const CORNER_ROOM = PADDING + CORNER_GAP + CORNER_WIDTH;
/** Each step halves the picture: three make letters unreadable, not shapes. */
const BLUR_STEPS = 3;
const SHADE = "rgba(9, 9, 11, 0.55)";
const LIGHT = "#ffffff";
const DARK = "#09090b";

type FocusOptions = {
  boxes: readonly PictureBox[];
  /** Pixels of the canvas per unit of `boxes`. */
  scale: number;
  /** Whether the rest is blurred and darkened. */
  shade: boolean;
  /** Whether the corners of the boxes are marked. */
  corners: boolean;
};

/** Black on a light background, white on a dark one. */
export function contrastOf(pixels: ArrayLike<number>) {
  let sum = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const [red = 0, green = 0, blue = 0] = [
      pixels[index],
      pixels[index + 1],
      pixels[index + 2],
    ];
    sum += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  const average = sum / Math.max(1, pixels.length / 4);
  return average > 127 ? DARK : LIGHT;
}

/** The part of a box inside the picture, with `room` around it. */
export function clampBox(
  { left, top, width, height }: PictureBox,
  size: { width: number; height: number },
  room: number,
): PictureBox | null {
  const from = { left: Math.max(left, room), top: Math.max(top, room) };
  const right = Math.min(left + width, size.width - room);
  const bottom = Math.min(top + height, size.height - room);
  return right > from.left && bottom > from.top
    ? { ...from, width: right - from.left, height: bottom - from.top }
    : null;
}

function createCanvas(source: HTMLCanvasElement, divide: number) {
  const canvas = source.ownerDocument.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width / divide));
  canvas.height = Math.max(1, Math.round(source.height / divide));
  return canvas;
}

function drawWhole(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  const pen = to.getContext("2d");
  if (!pen) return;
  pen.imageSmoothingEnabled = true;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(from, 0, 0, to.width, to.height);
}

// By halving and doubling, since Safari has no `filter` on a canvas.
function blurred(source: HTMLCanvasElement, steps: number) {
  const sizes = Array.from({ length: steps }, (_, step) =>
    createCanvas(source, 2 ** (step + 1)),
  );
  let last = source;
  for (const next of [...sizes, ...sizes.slice(0, -1).reverse()]) {
    drawWhole(last, next);
    last = next;
  }
  return last;
}

type Corner = { colour: string; bars: [number, number, number, number][] };

/** Reads the picture a few pixels at a time, away from the canvas itself. */
function createSampler(picture: HTMLCanvasElement) {
  const canvas = picture.ownerDocument.createElement("canvas");
  canvas.width = canvas.height = 8;
  // Read at once each time: a canvas kept on the graphics card warns of it.
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  return (left: number, top: number, size: number) => {
    if (!pen) return LIGHT;
    const x = Math.min(Math.max(0, left), picture.width - size);
    const y = Math.min(Math.max(0, top), picture.height - size);
    pen.drawImage(picture, x, y, size, size, 0, 0, 8, 8);
    return contrastOf(pen.getImageData(0, 0, 8, 8).data);
  };
}

function cornersOf(
  box: PictureBox,
  scale: number,
  sample: ReturnType<typeof createSampler>,
): Corner[] {
  const out = CORNER_ROOM * scale;
  const length = CORNER_LENGTH * scale;
  const width = CORNER_WIDTH * scale;
  const sides = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const;
  return sides.map(([sideX, sideY]) => {
    const x = (box.left + box.width * sideX) * scale + (sideX ? out : -out);
    const y = (box.top + box.height * sideY) * scale + (sideY ? out : -out);
    const left = sideX ? x - length : x;
    const top = sideY ? y - length : y;
    return {
      colour: sample(left, top, length),
      bars: [
        [left, sideY ? y - width : y, length, width],
        [sideX ? x - width : x, top, width, length],
      ],
    };
  });
}

/**
 * Puts the focus of a picture on `boxes`: all around them is blurred and
 * darkened, or their corners are marked in what stands out there, or both.
 */
export function focusPicture(
  canvas: HTMLCanvasElement,
  { boxes, scale, shade, corners }: FocusOptions,
) {
  const pen = canvas.getContext("2d");
  const size = { width: canvas.width / scale, height: canvas.height / scale };
  const room = corners ? CORNER_ROOM : 0;
  // Without corners it would be a line of the page around the element.
  const padding = corners ? PADDING : 0;
  const shown = boxes.flatMap((box) => clampBox(box, size, room) ?? []);
  if (!pen || shown.length === 0) return;

  if (shade) {
    const sharp = createCanvas(canvas, 1);
    drawWhole(canvas, sharp);
    // A dense screen has more pixels to the same letter.
    const steps = BLUR_STEPS + (scale >= 1.5 ? 1 : 0);
    drawWhole(blurred(canvas, steps), canvas);
    pen.fillStyle = SHADE;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    for (const { left, top, width, height } of shown) {
      const part = [
        (left - padding) * scale,
        (top - padding) * scale,
        (width + padding * 2) * scale,
        (height + padding * 2) * scale,
      ] as const;
      pen.drawImage(sharp, ...part, ...part);
    }
  }
  if (!corners) return;
  // All read before any is drawn: boxes may share a corner, and the lines of
  // the first would change what the second stands out from.
  const sample = createSampler(canvas);
  const marks = shown.flatMap((box) => cornersOf(box, scale, sample));
  for (const { colour, bars } of marks) {
    pen.fillStyle = colour;
    for (const bar of bars) pen.fillRect(...bar);
  }
}
