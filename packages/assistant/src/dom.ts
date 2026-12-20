const SVG_NS = "http://www.w3.org/2000/svg";

type Props = {
  className?: string;
  text?: string;
  /** Any attribute, `aria-*` included. */
  attributes?: Record<string, string>;
};

export function createElement<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  { className, text, attributes = {} }: Props = {},
  children: (Node | null)[] = [],
) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  element.append(...children.filter((child) => child !== null));
  return element;
}

export function createButton(
  props: Props,
  onClick: () => void,
  children: Node[] = [],
) {
  const button = createElement("button", props, children);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

// 24 by 24 stroked paths.
const ICONS = {
  comment: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  voice: "M4 10v4M8.5 6v12M13 9v6M17.5 4v16M22 10v4",
  select:
    "M12.03 12.68a.5.5 0 0 1 .65-.65l9 3.5a.5.5 0 0 1-.03.95l-3.45 1.06a1 1 0 0 0-.66.66l-1.06 3.45a.5.5 0 0 1-.95.03zM5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h2M14 3h1M3 9v1M21 9v2M3 14v1",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  settings:
    "M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4",
  back: "M15 18l-6-6 6-6",
  close: "M18 6L6 18M6 6l12 12",
  collapse: "M6 9l6 6 6-6",
  send: "M12 19V5M5 12l7-7 7 7",
  check: "M20 6L9 17l-5-5",
  stop: "M7 7h10v10H7z",
  sound: "M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  undo: "M3 7v6h6M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13",
  retry: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5",
  microphone:
    "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3",
  microphoneOff:
    "M2 2l20 20M18.89 13.23A7.12 7.12 0 0 0 19 12v-2M5 10v2a7 7 0 0 0 12 5M15 9.34V5a3 3 0 0 0-5.68-1.33M9 9v3a3 3 0 0 0 5.12 2.12M12 19v3",
  spectate:
    "M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  spectateOff:
    "M10.73 5.08a10.74 10.74 0 0 1 11.21 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49M14.08 14.16a3 3 0 0 1-4.24-4.24M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14M2 2l20 20",
  follow: "M3 11l19-9-9 19-2-8-8-2z",
  restart:
    "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM12 7v6M9 10h6",
  log: "M4 6h16M4 12h16M4 18h10",
  hangUp:
    "M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91M22 2L2 22",
} as const;

export type IconName = keyof typeof ICONS;

/** A button that is only an icon: its name is read out and shown on hover. */
export function createIconButton(
  icon: IconName,
  name: string,
  onClick: () => void,
  className = "",
) {
  const button = createButton(
    { className: `icon-button ${className}`.trim() },
    onClick,
  );
  setIcon(button, icon, name);
  return button;
}

export function setIcon(button: Element, icon: IconName, name: string) {
  button.setAttribute("aria-label", name);
  button.setAttribute("title", name);
  button.replaceChildren(createIcon(icon, 18));
}

/** A mouse arrow with its tip at the corner, coloured by the stylesheet. */
export function createPointerArrow(className: string) {
  const arrow = document.createElementNS(SVG_NS, "svg");
  arrow.setAttribute("class", className);
  arrow.setAttribute("viewBox", "-1.5 -1.5 20 24");
  arrow.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(SVG_NS, "path");
  shape.setAttribute("d", "M0 0v17l4.1-3.8 2.7 6.3 3.2-1.4-2.7-6.2h5.7z");
  arrow.appendChild(shape);
  return arrow;
}

export function createIcon(name: IconName, size: number) {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [attribute, value] of Object.entries({
    width: String(size),
    height: String(size),
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  })) {
    svg.setAttribute(attribute, value);
  }
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICONS[name]);
  svg.appendChild(path);
  return svg;
}
