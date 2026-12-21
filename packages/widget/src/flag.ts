const SVG_NS = "http://www.w3.org/2000/svg";

export const FLAG_WIDTH = 24;
export const FLAG_HEIGHT = 28;
/** Where the foot of the pole is in the picture, which stands on the anchor. */
const FOOT = { x: 4, y: 27 };
const CLOTH =
  "M4.5 3c3.2-1.7 6-1 8.7.2s5.6 1.6 8.8.1v11.4c-3.2 1.5-6 1.1-8.8-.1s-5.5-1.9-8.7-.2z";
const POLE = "M3 2.5a1 1 0 0 1 2 0V26a1 1 0 0 1-2 0z";

/** The look of a pin, drawn the same on the page and on a copy of it. */
export const FLAG_CSS = `
  /* Positioned at the anchor: the translate puts the foot of the pole on it. */
  .pin {
    all: initial;
    position: absolute;
    display: block;
    width: ${FLAG_WIDTH}px;
    height: ${FLAG_HEIGHT}px;
    color: #dc2626;
    cursor: pointer;
    pointer-events: auto;
    transform: translate(-${FOOT.x}px, -${FOOT.y}px);
  }
  .pin[hidden] { display: none; }
  .pin[data-specify-pin-side="left"] { transform: translate(-${FLAG_WIDTH - FOOT.x}px, -${FOOT.y}px); }
  /* A finger needs more than the flag. */
  .pin::before { content: ""; position: absolute; inset: -6px; }

  .pin-flag {
    position: absolute;
    inset: 0;
    display: block;
    overflow: visible;
    fill: currentColor;
    /* Told from a red or a dark page. */
    stroke: #fff;
    stroke-width: 2.5px;
    stroke-linejoin: round;
    paint-order: stroke;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    transform-origin: ${FOOT.x}px ${FOOT.y}px;
    transition: transform 0.14s ease-out;
  }
  .pin[data-specify-pin-side="left"] .pin-flag { transform-origin: ${FLAG_WIDTH / 2}px ${FOOT.y}px; transform: scaleX(-1); }
  .pin:is(:hover, :focus-visible, .pin-active) .pin-flag { transform: scale(1.15); }
  .pin[data-specify-pin-side="left"]:is(:hover, :focus-visible, .pin-active) .pin-flag { transform: scale(-1.15, 1.15); }

  .pin-number {
    position: absolute;
    top: -1px;
    left: calc(100% + 4px);
    padding: 0 6px;
    background: currentColor;
    font: 700 12px/20px var(--pin-font, sans-serif);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    visibility: hidden;
  }
  .pin-number span { color: #fff; }
  .pin[data-specify-pin-side="left"] .pin-number { right: calc(100% + 4px); left: auto; }
  .pin:is(:hover, :focus-visible, .pin-active) .pin-number { visibility: visible; }

  @media (prefers-reduced-motion: reduce) {
    .pin-flag { transition: none; }
  }
`;

export type Flag = {
  element: HTMLButtonElement;
  setNumber: (number: number) => void;
};

/** A red flag, with its number beside it only while it is pointed at. */
export function createFlag(document: Document): Flag {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "pin";
  element.setAttribute("part", "pin");
  const picture = document.createElementNS(SVG_NS, "svg");
  picture.setAttribute("class", "pin-flag");
  picture.setAttribute("viewBox", `0 0 ${FLAG_WIDTH} ${FLAG_HEIGHT}`);
  picture.setAttribute("width", String(FLAG_WIDTH));
  picture.setAttribute("height", String(FLAG_HEIGHT));
  picture.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(SVG_NS, "path");
  shape.setAttribute("d", `${POLE}${CLOTH}`);
  picture.appendChild(shape);
  const label = document.createElement("span");
  label.className = "pin-number";
  const text = document.createElement("span");
  label.appendChild(text);
  element.append(picture, label);
  return {
    element,
    setNumber(number) {
      text.textContent = `#${number}`;
    },
  };
}
