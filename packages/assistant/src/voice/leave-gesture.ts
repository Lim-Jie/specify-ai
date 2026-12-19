/** Less than this is a hand resting on the trackpad. */
const SCROLLED_PX = 40;
/** A scroll that began before the view opened still rolls on without a break. */
const NEW_SCROLL_AFTER_MS = 200;
const LINE_PX = 16;

const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);

type LeaveGestureInput = {
  /** What the User would scroll or press to get back to their own page. */
  surface: HTMLElement;
  /** True for the tool's own controls on the surface. */
  isControl: (target: Element) => boolean;
  /** True while something over the view takes the keys. */
  isCovered: () => boolean;
  onLeave: () => void;
};

/** Notices that the User wants their own page back: a scroll, a press, a key. */
export function createLeaveGesture({
  surface,
  isControl,
  isCovered,
  onLeave,
}: LeaveGestureInput) {
  let listening: AbortController | null = null;
  let lastWheelAt = 0;
  let isNewScroll = false;
  let scrolled = 0;

  const isOnControl = ({ target }: Event) =>
    target instanceof Element && isControl(target);

  function onWheel(event: WheelEvent) {
    if (isOnControl(event)) return;
    if (event.timeStamp - lastWheelAt > NEW_SCROLL_AFTER_MS) {
      isNewScroll = true;
      scrolled = 0;
    }
    lastWheelAt = event.timeStamp;
    if (!isNewScroll) return;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : LINE_PX;
    scrolled += (Math.abs(event.deltaX) + Math.abs(event.deltaY)) * unit;
    if (scrolled >= SCROLLED_PX) onLeave();
  }

  function onKey(event: KeyboardEvent) {
    if (isCovered()) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      onLeave();
      return;
    }
    const isOnPage = event.target === document.body;
    if (isOnPage && SCROLL_KEYS.has(event.key)) onLeave();
  }

  return {
    start() {
      listening?.abort();
      listening = new AbortController();
      const { signal } = listening;
      lastWheelAt = performance.now();
      isNewScroll = false;
      const leave = (event: Event) => {
        if (!isOnControl(event)) onLeave();
      };
      surface.addEventListener("wheel", onWheel, { passive: true, signal });
      surface.addEventListener("touchmove", leave, { passive: true, signal });
      // Not on the way down: the rest of the press would land on the page.
      surface.addEventListener("click", leave, { signal });
      window.addEventListener("keydown", onKey, { capture: true, signal });
    },
    stop() {
      listening?.abort();
      listening = null;
    },
  };
}
