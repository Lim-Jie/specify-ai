import { resolveElement, STATUS_COLORS } from "@workspace/widget-core";
import type {
  FeedbackItem,
  Labels,
  SelectorStrategies,
} from "@workspace/widget-core";

import type { AreaRect } from "./area-gesture.js";
import type { AreaFrame } from "./area-frame.js";
import { createFlag } from "./flag.js";
import type { Flag } from "./flag.js";
import type { FocusShade } from "./focus-shade.js";
import {
  getPinAnchor,
  getViewportAnchoringKind,
  placePin,
  spreadPins,
} from "./pin-placement.js";

// Finding the elements again costs more than reading where they are, so it is
// done less often than every frame, which is still soon for one shown late.
const FIND_EVERY_MS = 250;
const EXCERPT_LENGTH = 50;

export type PinLayer = {
  /** One pin per item; a pin already on screen for an id is kept and updated. */
  render: (items: FeedbackItem[]) => void;
  setShown: (shown: boolean) => void;
  /** The pin on screen for an item, or null when the item has none. */
  pinOf: (id: string) => HTMLElement | null;
  /**
   * Keeps the page dark around the active item's element or area, and the
   * number of its pin shown, if it has one.
   */
  setActive: (item: FeedbackItem | null) => void;
  destroy: () => void;
};

export function statusColor(status: string) {
  // why: the status comes from an API response, so a newer server can send one this build does not know
  const colors: Partial<Record<string, string>> = STATUS_COLORS;
  return colors[status] ?? STATUS_COLORS.new;
}

/** Each item's pin number, counting from 1 in the order the items were created. */
export function numberPins(items: Pick<FeedbackItem, "id" | "createdAt">[]) {
  const byCreation = [...items].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  return new Map(byCreation.map((item, index) => [item.id, index + 1]));
}

/**
 * Whether the Feedback is about a Selection. A Feedback about a narrated
 * Recording has none, and never gets a pin.
 */
export function hasSelection(
  item: Pick<FeedbackItem, "selector" | "clickX" | "clickY" | "metadata">,
) {
  return (
    item.selector != null ||
    item.clickX != null ||
    item.clickY != null ||
    Boolean(item.metadata?.selectors)
  );
}

/** Resolved and closed Feedback stay in the list but get no pin. */
export function hasOpenPin(item: FeedbackItem) {
  return (
    hasSelection(item) && item.status !== "resolved" && item.status !== "closed"
  );
}

export function resolveTarget(
  item: Pick<FeedbackItem, "selector" | "metadata">,
  page?: Document,
) {
  const strategies = item.metadata?.selectors as SelectorStrategies | undefined;
  if (!item.selector && !strategies) return null;
  const description = item.metadata?.elementDescription;
  return resolveElement(
    item.selector,
    strategies,
    page,
    typeof description === "string" ? description : undefined,
  );
}

/**
 * Where an area Feedback's area sits now, from its container's current box:
 * the pin anchor is the area's top-left corner inside the container (ADR-0026).
 * `null` for an element Feedback.
 */
export function readPinArea(
  metadata: unknown,
  containerRect: Pick<DOMRect, "left" | "top" | "width" | "height">,
): AreaRect | null {
  const record =
    metadata && typeof metadata === "object"
      ? (metadata as Record<string, unknown>)
      : null;
  const selection = record?.selection as { area?: unknown } | undefined;
  const area = selection?.area as Partial<AreaRect> | undefined;
  const anchor = getPinAnchor(metadata);
  if (
    !anchor ||
    typeof area?.width !== "number" ||
    typeof area.height !== "number"
  ) {
    return null;
  }
  return {
    left: containerRect.left + containerRect.width * anchor.x,
    top: containerRect.top + containerRect.height * anchor.y,
    width: area.width,
    height: area.height,
  };
}

/** What a pin is about, as it is on the window now. `null` when out of reach. */
export function readPinBox(
  { metadata }: Pick<FeedbackItem, "metadata">,
  target: Element,
): AreaRect | null {
  const box = target.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return readPinArea(metadata, box) ?? box;
}

/**
 * Pins for Feedback items, each on the element it was left on, placed again
 * every frame while they are shown, so they follow a box that scrolls, a page
 * that moves and an element that shows late. Pointing at a pin darkens the
 * page around its element with `shade`, and draws the area of an area Feedback
 * in `areaFrame`.
 */
export function createPinLayer(
  document: Document,
  container: ShadowRoot,
  labels: Labels,
  shade: FocusShade,
  areaFrame: AreaFrame,
  onPinClick: (item: FeedbackItem, pin: HTMLElement) => void,
): PinLayer {
  const layer = document.createElement("div");
  layer.className = "pins";
  container.appendChild(layer);

  let pins: { item: FeedbackItem; flag: Flag; target: Element | null }[] = [];
  let active: FeedbackItem | null = null;
  let foundAt = -Infinity;
  let frame: number | null = null;

  function find(now: number) {
    for (const pin of pins) pin.target = resolveTarget(pin.item);
    foundAt = now;
  }

  function place() {
    const view = {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    };
    const positions = pins.map(({ item, target }) =>
      placePin(
        item,
        target && {
          rect: target.getBoundingClientRect(),
          readTargetKind: () => getViewportAnchoringKind(target),
        },
        view,
      ),
    );
    spreadPins(positions, view).forEach((position, index) => {
      const element = pins[index]?.flag.element;
      if (!element) return;
      element.hidden = position === null;
      if (!position) return;
      element.dataset.specifyPinMode = position.mode;
      element.dataset.specifyPinSide = position.side;
      element.style.position =
        position.mode === "document" ? "absolute" : "fixed";
      element.style.top = `${position.top}px`;
      element.style.left = `${position.left}px`;
    });
  }

  function draw(now: number) {
    frame = window.requestAnimationFrame(draw);
    const isTargetGone = pins.some(
      ({ target }) => target?.isConnected === false,
    );
    if (isTargetGone || now - foundAt >= FIND_EVERY_MS) find(now);
    place();
  }

  /** Draws while pins are shown, and stops when there are none to see. */
  function keepDrawing() {
    const isWanted = !layer.hidden && pins.length > 0;
    if (isWanted && frame === null) {
      frame = window.requestAnimationFrame(draw);
    } else if (!isWanted && frame !== null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
  }

  function outline(item: FeedbackItem | null) {
    shade.hide();
    areaFrame.hide();
    const target = item && resolveTarget(item);
    if (!item || !target) return;
    shade.follow(() => readPinBox(item, target));
    const area = readPinArea(item.metadata, target.getBoundingClientRect());
    // Read from the anchor on every update, so the area stays on its pin when
    // the container resizes.
    if (area) {
      areaFrame.track(target, (box) => readPinArea(item.metadata, box) ?? area);
    }
  }

  function createPin() {
    const flag = createFlag(document);
    const { element } = flag;
    const itemHere = () => pins.find((pin) => pin.flag === flag)?.item ?? null;
    const pointAt = () => outline(itemHere());
    // Leaving a pin goes back to the one whose popover is open.
    const leave = () => outline(active);
    element.addEventListener("mouseenter", pointAt);
    element.addEventListener("mouseleave", leave);
    element.addEventListener("focus", () => {
      if (element.matches(":focus-visible")) pointAt();
    });
    element.addEventListener("blur", leave);
    element.addEventListener("click", () => {
      const item = itemHere();
      if (item) onPinClick(item, element);
    });
    return flag;
  }

  function fillPin(flag: Flag, item: FeedbackItem, number = 0) {
    const { element } = flag;
    element.dataset.specifyPinId = item.id;
    flag.setNumber(number);
    element.setAttribute(
      "aria-label",
      labels.pinAriaLabel(item.comment.slice(0, EXCERPT_LENGTH)),
    );
    element.classList.toggle("pin-active", item.id === active?.id);
    return flag;
  }

  return {
    render(items) {
      // Kept by id so an open pin popover stays anchored across list reloads.
      const existing = new Map(pins.map(({ item, flag }) => [item.id, flag]));
      const numbers = numberPins(items);
      pins = items.map((item) => ({
        item,
        flag: fillPin(
          existing.get(item.id) ?? createPin(),
          item,
          numbers.get(item.id),
        ),
        target: null,
      }));
      layer.replaceChildren(...pins.map(({ flag }) => flag.element));
      outline(active);
      find(performance.now());
      place();
      keepDrawing();
    },
    pinOf(id) {
      return pins.find(({ item }) => item.id === id)?.flag.element ?? null;
    },
    setShown(shown) {
      layer.hidden = !shown;
      if (!shown) outline(null);
      keepDrawing();
    },
    setActive(item) {
      active = item;
      for (const pin of pins) {
        pin.flag.element.classList.toggle(
          "pin-active",
          pin.item.id === item?.id,
        );
      }
      outline(item);
    },
    destroy() {
      pins = [];
      keepDrawing();
      outline(null);
      layer.remove();
    },
  };
}
