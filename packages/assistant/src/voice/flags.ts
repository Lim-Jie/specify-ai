import { cutText, DEFAULT_LABELS } from "@workspace/widget-core";
import type { FeedbackItem } from "@workspace/widget-core";
import {
  createFlag,
  getViewportAnchoringKind,
  holePath,
  placePin,
  readPinBox,
  spreadPins,
} from "@workspace/widget/internal";
import type { Flag } from "@workspace/widget/internal";

import { createElement } from "../dom.js";
import type { FlaggedComment } from "./compiled.js";
import type { View } from "./view.js";

const NAME_LENGTH = 50;
/** What a browser means by one line of a wheel that counts in lines. */
const LINE_HEIGHT = 16;

export type OpenComment = (
  item: FeedbackItem,
  anchor: HTMLElement,
  onClose: () => void,
) => () => void;

type FlagsInput = {
  container: ShadowRoot;
  view: View;
  flagged: () => readonly FlaggedComment[];
  openComment: OpenComment;
};

/**
 * The flags of the comments over the assistant's copy, as the Widget has them
 * on the User's own page: the number shows on a flag that is pointed at, and
 * the page around its element goes dark.
 */
export function createFlags({
  container,
  view,
  flagged,
  openComment,
}: FlagsInput) {
  const shade = createElement("div", { className: "flag-shade" });
  shade.hidden = true;
  const element = createElement("div", { className: "flags" }, [shade]);
  // Beneath the assistant's cursor.
  view.layer.prepend(element);
  const flags = new Map<string, Flag>();
  const listening = new AbortController();
  let pointedAt: string | null = null;
  let opened: { id: string; close: () => void } | null = null;

  function toggle(id: string) {
    if (opened?.id === id) {
      opened.close();
      return;
    }
    open(id);
  }

  function open(id: string) {
    const flag = flags.get(id);
    const comment = flagged().find(({ item }) => item.id === id);
    if (!flag || !comment) return;
    const close = openComment(comment.item, flag.element, () => {
      if (opened?.id === id) opened = null;
    });
    opened = { id, close };
  }

  function make(id: string) {
    const flag = createFlag(document);
    const point = () => {
      pointedAt = id;
    };
    const leave = () => {
      if (pointedAt === id) pointedAt = null;
    };
    flag.element.addEventListener("pointerenter", point);
    flag.element.addEventListener("pointerleave", leave);
    flag.element.addEventListener("focus", () => {
      if (flag.element.matches(":focus-visible")) point();
    });
    flag.element.addEventListener("blur", leave);
    flag.element.addEventListener("click", () => toggle(id));
    flags.set(id, flag);
    element.append(flag.element);
    return flag;
  }

  function forgetGone(comments: readonly FlaggedComment[]) {
    for (const [id, flag] of flags) {
      if (comments.some(({ item }) => item.id === id)) continue;
      if (opened?.id === id) opened.close();
      if (pointedAt === id) pointedAt = null;
      flag.element.remove();
      flags.delete(id);
    }
  }

  function drawShade(comments: readonly FlaggedComment[]) {
    const id = pointedAt ?? opened?.id;
    const comment = comments.find(({ item }) => item.id === id);
    const box = comment?.target && readPinBox(comment.item, comment.target);
    shade.hidden = !box;
    if (box) shade.style.clipPath = holePath(box);
  }

  // The layer is not part of what scrolls, so a wheel over a flag is passed on.
  element.addEventListener(
    "wheel",
    (event) => {
      const isInLines = event.deltaMode === WheelEvent.DOM_DELTA_LINE;
      view.scrollBy(event.deltaY * (isInLines ? LINE_HEIGHT : 1));
    },
    { passive: true },
  );
  // The comment closes on a press elsewhere, which the Widget does not see.
  window.addEventListener(
    "pointerdown",
    (event) => {
      const path = event.composedPath();
      if (path.includes(container) && !path.includes(element)) opened?.close();
    },
    { capture: true, signal: listening.signal },
  );

  return {
    open,
    close: () => opened?.close(),
    /** Once per frame while the copy is seen. */
    draw() {
      const frame = view.loaded?.defaultView;
      if (!frame) return;
      const comments = flagged();
      forgetGone(comments);
      const size = {
        width: frame.innerWidth,
        height: frame.innerHeight,
        scrollX: frame.scrollX,
        scrollY: frame.scrollY,
      };
      const places = comments.map(
        ({ item, target }) =>
          target &&
          placePin(
            item,
            {
              rect: target.getBoundingClientRect(),
              readTargetKind: () => getViewportAnchoringKind(target),
            },
            size,
          ),
      );
      spreadPins(places, size).forEach((place, index) => {
        const comment = comments[index];
        if (!comment) return;
        const { item, number } = comment;
        const flag = flags.get(item.id) ?? make(item.id);
        flag.element.hidden = !place;
        if (!place) return;
        flag.setNumber(number);
        flag.element.setAttribute(
          "aria-label",
          DEFAULT_LABELS.pinAriaLabel(cutText(item.comment, NAME_LENGTH)),
        );
        flag.element.dataset.specifyPinSide = place.side;
        flag.element.classList.toggle("pin-active", opened?.id === item.id);
        const isInPage = place.mode === "document";
        flag.element.style.left = `${place.left - (isInPage ? size.scrollX : 0)}px`;
        flag.element.style.top = `${place.top - (isInPage ? size.scrollY : 0)}px`;
      });
      drawShade(comments);
    },
    destroy() {
      opened?.close();
      listening.abort();
      element.remove();
    },
  };
}
