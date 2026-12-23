import { createElement } from "../dom.js";
import { createEntries } from "./entries.js";
import type { Message } from "./transcript.js";

/** As tall as the two places of the agents beside it. */
const LEAST_HEIGHT = 78;
const MOST_HEIGHT = 340;
/** The page behind it stays in sight. */
const MOST_OF_WINDOW = 0.45;
const KEY_STEP = 40;
/** A press that moves less than this is not a drag. */
const DRAG_FROM = 4;

const mostHeight = () =>
  Math.min(MOST_HEIGHT, Math.round(window.innerHeight * MOST_OF_WINDOW));

type TranscriptInput = {
  userName: string;
  /** Which way the panel grows: up from the bottom of the window, or down. */
  grows: "up" | "down";
};

/**
 * What is being said now, by the User or the assistant; all of it is in the log.
 * It grows with the words to a few lines and then scrolls, and the handle makes
 * it as tall as the User drags it.
 */
export function createPanelTranscript({ userName, grows }: TranscriptInput) {
  const entries = createEntries(
    { user: userName || "You", assistant: "Assistant" },
    "What was said",
  );
  const handle = createElement("div", {
    className: "panel-handle",
    attributes: {
      role: "separator",
      "aria-orientation": "horizontal",
      "aria-label": "Height of the transcript",
      "aria-valuemin": String(LEAST_HEIGHT),
      tabindex: "0",
      title: "Drag to see more",
    },
  });
  const direction = grows === "up" ? -1 : 1;
  /** Null until the User has chosen one: then it fits what was said. */
  let height: number | null = null;
  let shownId: string | undefined;
  let drag: { from: number; height: number; moved: boolean } | null = null;

  function setHeight(next: number | null) {
    const most = mostHeight();
    height = next && Math.min(Math.max(Math.round(next), LEAST_HEIGHT), most);
    entries.element.style.height = height ? `${height}px` : "";
    entries.element.toggleAttribute("data-sized", height !== null);
    handle.setAttribute("aria-valuemax", String(most));
    handle.setAttribute(
      "aria-valuenow",
      String(height ?? entries.element.clientHeight),
    );
    entries.followNewest();
  }

  const listening = new AbortController();
  // On the window: the host's guard stops a press before it gets in here.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !event.composedPath().includes(handle)) return;
      // Else the drag selects the text it passes.
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      drag = {
        from: event.clientY,
        height: entries.element.clientHeight,
        moved: false,
      };
    },
    { capture: true, signal: listening.signal },
  );
  handle.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const distance = event.clientY - drag.from;
    if (!drag.moved && Math.abs(distance) < DRAG_FROM) return;
    drag.moved = true;
    setHeight(drag.height + distance * direction);
  });
  handle.addEventListener("pointerup", () => {
    if (drag && !drag.moved) setHeight(height === null ? mostHeight() : null);
    drag = null;
  });
  handle.addEventListener("pointercancel", () => (drag = null));
  handle.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setHeight(entries.element.clientHeight + step * direction * KEY_STEP);
  });

  return {
    element: entries.element,
    handle,
    render(messages: readonly Message[]) {
      const newest = messages.filter(({ role }) => role !== "note").at(-1);
      entries.render(newest ? [newest] : []);
      handle.hidden = !newest;
      if (newest?.id === shownId) return;
      shownId = newest?.id;
      entries.pin();
    },
    pin: entries.pin,
    destroy: () => listening.abort(),
  };
}
