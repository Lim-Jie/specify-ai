const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * How a shape is drawn: `line` in the colour of the text, `tone` filled with
 * the accent, `card` a line over a filled ground, `cut` in that ground's colour.
 */
type Shape = ["line" | "tone" | "card" | "cut", string];

// 24 by 24. Each has one part in the accent, which tells them apart at a glance.
const ART = {
  logo: [
    [
      "tone",
      "M6 3.5h12A3 3 0 0 1 21 6.5v8a3 3 0 0 1-3 3H8.6l-3.9 3.3A1 1 0 0 1 3 20V6.5a3 3 0 0 1 3-3z",
    ],
  ],
  chats: [
    [
      "tone",
      "M10.5 2.5h7.5a3.5 3.5 0 0 1 3.5 3.5v4.5a3.5 3.5 0 0 1-3.5 3.5h-7.5a3.5 3.5 0 0 1-3.5-3.5V6a3.5 3.5 0 0 1 3.5-3.5z",
    ],
    [
      "card",
      "M5.7 8.5h7.6a3.2 3.2 0 0 1 3.2 3.2v3.6a3.2 3.2 0 0 1-3.2 3.2H9.5l-3.7 2.9v-2.9a3.2 3.2 0 0 1-3.3-3.2v-3.6a3.2 3.2 0 0 1 3.2-3.2z",
    ],
    ["line", "M6.5 13.5h.01M9.5 13.5h.01M12.5 13.5h.01"],
  ],
  view: [
    [
      "line",
      "M10 19.5H6A3 3 0 0 1 3 16.5v-9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3V11M3 9h18",
    ],
    ["tone", "M11.5 12.3l9.7 3.7-4.2 1.5-1.7 4.2z"],
  ],
  select: [
    [
      "line",
      "M3.5 8V6A2.5 2.5 0 0 1 6 3.5h2M16 3.5h2A2.5 2.5 0 0 1 20.5 6v2M20.5 16v2a2.5 2.5 0 0 1-2.5 2.5h-2M8 20.5H6A2.5 2.5 0 0 1 3.5 18v-2",
    ],
    [
      "tone",
      "M9.5 7.5h5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z",
    ],
  ],
  list: [
    [
      "line",
      "M10.5 20.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5h9A2.5 2.5 0 0 1 18.5 6v4M8.5 8h6M8.5 12h3",
    ],
    ["tone", "M17 12.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6z"],
    ["cut", "M14.9 17.1l1.5 1.5 2.8-3"],
  ],
  settings: [
    ["line", "M3.5 7.5h6.5M18 7.5h2.5M3.5 16.5H6M14 16.5h6.5"],
    ["tone", "M14 4.3a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z"],
    ["tone", "M10 13.3a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z"],
  ],
  record: [
    ["line", "M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"],
    [
      "tone",
      "M12 2.5a3.3 3.3 0 0 0-3.3 3.3v5a3.3 3.3 0 0 0 6.6 0v-5A3.3 3.3 0 0 0 12 2.5z",
    ],
  ],
} as const satisfies Record<string, readonly Shape[]>;

export type ArtName = keyof typeof ART;

function createSvg(className: string, size: number) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  return svg;
}

function addPath(svg: SVGElement, className: string, d: string) {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("class", className);
  path.setAttribute("d", d);
  svg.append(path);
}

/** A picture of the menu, coloured by the stylesheet. */
export function createArt(name: ArtName, size: number) {
  const svg = createSvg("art", size);
  for (const [kind, d] of ART[name]) addPath(svg, `art-${kind}`, d);
  return svg;
}

/** The assistant's ball at rest, until the one that moves takes its place. */
export function createStillBall() {
  const svg = createSvg("still-ball", 28);
  addPath(svg, "sky", "M0 0h24v24H0z");
  addPath(svg, "shine", "M8.5 1.5a5.5 4 0 1 0 .01 0z");
  addPath(svg, "water", "M0 11c4-3.5 8-1.5 12 .3s8 2 12-1.3v14H0z");
  addPath(svg, "deep", "M0 16.5c4.5 1.8 7-1.5 12-1.3s8 2.6 12 .8v8H0z");
  return svg;
}
