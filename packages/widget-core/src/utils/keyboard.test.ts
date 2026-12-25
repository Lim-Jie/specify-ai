import { describe, expect, it } from "vitest";

import { isComposing } from "./keyboard.js";

function keydown(init: { isComposing?: boolean; keyCode?: number }) {
  return {
    key: "Escape",
    isComposing: init.isComposing ?? false,
    keyCode: init.keyCode ?? 27,
  } as KeyboardEvent;
}

describe("isComposing", () => {
  it("knows a key pressed while a word is being chosen", () => {
    expect(isComposing(keydown({ isComposing: true, keyCode: 229 }))).toBe(
      true,
    );
  });

  it("knows the key that ends a word, once the composition has ended", () => {
    expect(isComposing(keydown({ keyCode: 229 }))).toBe(true);
  });

  it("leaves an ordinary key press alone", () => {
    expect(isComposing(keydown({}))).toBe(false);
  });
});
