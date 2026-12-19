import { vi } from "vitest";

const BOX = { left: 10, top: 20, width: 100, height: 30 };

/** jsdom lays nothing out, so every element gets the same visible box. */
export function showPage(html: string) {
  // The names in a test page need no escaping.
  vi.stubGlobal("CSS", { escape: (name: string) => name });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({
      x: BOX.left,
      y: BOX.top,
      width: BOX.width,
      height: BOX.height,
    }),
  );
  document.body.innerHTML = html;
}

export function pick(selector: string) {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}.`);
  return element;
}
