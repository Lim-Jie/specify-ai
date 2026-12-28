import { REFERRER_POLICY } from "@workspace/widget-core";
import type { Labels } from "@workspace/widget-core";

import { createIcon } from "./icons.js";

export type ViewerPicture = {
  url: string;
  /** Such as "Before", empty for a picture that stands alone. */
  name: string;
};

type ViewerLabels = Pick<Labels, "closeButton" | "enlargePicture">;

export type PictureViewer = {
  element: HTMLElement;
  /** Shows the picture at `index`, with the others one press away. */
  open: (pictures: readonly ViewerPicture[], index: number) => void;
  close: () => void;
  readonly isOpen: boolean;
};

/** Reads the same variables in the shadow root of the Widget and the assistant. */
export const PICTURE_VIEWER_CSS = `
  .viewer {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 12px;
    padding: 12px 24px 24px;
    background: rgba(9, 9, 11, 0.82);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    font: 500 14px/20px var(--viewer-font);
    animation: specify-viewer-in 0.18s ease-out;
  }
  .viewer-bar { display: flex; align-items: center; justify-content: center; min-height: 40px; }
  .viewer-tab, .viewer-close {
    all: initial;
    box-sizing: border-box;
    border: 1px solid transparent;
    color: rgba(255, 255, 255, 0.72);
    font: inherit;
    cursor: pointer;
  }
  .viewer-tab { padding: 7px 16px; }
  .viewer-tab:hover, .viewer-tab:focus-visible,
  .viewer-close:hover, .viewer-close:focus-visible { color: #fff; border-color: rgba(255, 255, 255, 0.4); }
  .viewer-tab[aria-pressed="true"] { border-color: #fff; background: #fff; color: #18181b; }
  .viewer-close { position: absolute; top: 12px; right: 24px; display: flex; padding: 10px; }
  .viewer-stage { display: grid; place-items: center; min-height: 0; }
  .viewer-image { display: block; max-width: 100%; max-height: 100%; min-width: 0; min-height: 0; object-fit: contain; background: #fff; }
  @keyframes specify-viewer-in { from { opacity: 0; } }
  @media (max-width: 600px) { .viewer { padding: 12px; } .viewer-close { right: 12px; } }
  @media (prefers-reduced-motion: reduce) { .viewer { animation: none; } }
`;

/** One picture over the whole page, with its pair to compare it to. */
export function createPictureViewer(
  document: Document,
  labels: ViewerLabels,
): PictureViewer {
  const element = document.createElement("div");
  element.className = "viewer";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.hidden = true;

  const bar = document.createElement("div");
  bar.className = "viewer-bar";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "viewer-close";
  closeButton.setAttribute("aria-label", labels.closeButton);
  closeButton.append(createIcon(document, "close", 18));
  const stage = document.createElement("div");
  stage.className = "viewer-stage";
  const image = document.createElement("img");
  image.referrerPolicy = REFERRER_POLICY;
  image.className = "viewer-image";
  stage.append(image);
  element.append(bar, closeButton, stage);

  const view = document.defaultView ?? window;
  let shown: readonly ViewerPicture[] = [];
  let at = 0;
  let returnTo: HTMLElement | null = null;

  function show(index: number) {
    const picture = shown[index];
    if (!picture) return;
    at = index;
    image.src = picture.url;
    image.alt = picture.name;
    element.setAttribute("aria-label", labels.enlargePicture(picture.name));
    [...bar.children].forEach((tab, position) =>
      tab.setAttribute("aria-pressed", String(position === index)),
    );
  }

  function createTab({ name }: ViewerPicture, index: number) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "viewer-tab";
    tab.textContent = name;
    tab.addEventListener("click", () => show(index));
    return tab;
  }

  function close() {
    if (element.hidden) return;
    view.removeEventListener("keydown", onKey, { capture: true });
    element.hidden = true;
    image.removeAttribute("src");
    returnTo?.focus();
    returnTo = null;
  }

  closeButton.addEventListener("click", close);
  element.addEventListener("click", (event) => {
    if (event.target === element || event.target === stage) close();
  });

  // On the window, before the page and before whatever opened the picture:
  // Escape closes the picture alone.
  function onKey(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === "Escape") close();
    else if (step) show(at + step);
    else if (event.key === "Tab") moveFocus(event.shiftKey ? -1 : 1);
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  /** Keeps the Tab key inside, since the page behind cannot be seen. */
  function moveFocus(step: number) {
    const stops = [...element.querySelectorAll("button")];
    const root = element.getRootNode() as ShadowRoot | Document;
    const index = stops.findIndex((stop) => stop === root.activeElement);
    stops[(index + step + stops.length) % stops.length]?.focus();
  }

  return {
    element,
    open(pictures, index) {
      const root = element.getRootNode() as ShadowRoot | Document;
      returnTo = root.activeElement as HTMLElement | null;
      shown = pictures;
      bar.replaceChildren(
        ...(pictures.length > 1 ? pictures.map(createTab) : []),
      );
      show(index);
      element.hidden = false;
      view.addEventListener("keydown", onKey, { capture: true });
      closeButton.focus();
    },
    close,
    get isOpen() {
      return !element.hidden;
    },
  };
}
