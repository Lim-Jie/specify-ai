import { isComposing } from "@workspace/widget-core";
import type { WidgetPosition } from "@workspace/widget-core";

import { createElement } from "../dom.js";

/** Matches the closing animation in the stylesheet. */
const CLOSING_MS = 200;

type SheetInput = {
  className: string;
  label: string;
  position: WidgetPosition;
  /** The User pressed beside it, or Escape. */
  onClose: () => void;
  /** True while something over the sheet takes the keys. */
  isCovered?: () => boolean;
};

/** A panel that slides over the page, from the side the tool is on. */
export function createSheet(
  { className, label, position, onClose, isCovered }: SheetInput,
  children: Node[],
) {
  const element = createElement(
    "div",
    {
      className: `sheet ${className}`,
      attributes: {
        role: "dialog",
        "aria-label": label,
        "data-from": position.includes("right") ? "right" : "left",
      },
    },
    children,
  );
  const backdrop = createElement("div", { className: "sheet-backdrop" });
  backdrop.addEventListener("click", onClose);
  element.hidden = backdrop.hidden = true;

  // Wherever the focus is, and before the site's own shortcuts.
  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || isComposing(event) || isCovered?.()) return;
    event.stopImmediatePropagation();
    onClose();
  }

  let open = false;
  let closing: ReturnType<typeof setTimeout> | undefined;

  return {
    element,
    backdrop,
    get isOpen() {
      return open;
    },
    setOpen(next: boolean) {
      if (next === open) return;
      open = next;
      clearTimeout(closing);
      for (const part of [element, backdrop]) {
        part.classList.toggle("closing", !open);
        if (open) part.hidden = false;
      }
      if (open) {
        window.addEventListener("keydown", closeOnEscape, true);
        return;
      }
      window.removeEventListener("keydown", closeOnEscape, true);
      closing = setTimeout(() => {
        element.hidden = backdrop.hidden = true;
      }, CLOSING_MS);
    },
    destroy() {
      clearTimeout(closing);
      window.removeEventListener("keydown", closeOnEscape, true);
      element.remove();
      backdrop.remove();
    },
  };
}
