import { STORAGE_KEY_TOKEN } from "@workspace/widget-core";
import { AI_VIEW_WINDOW_NAME } from "@workspace/voice-protocol";
import { afterEach, describe, expect, it } from "vitest";

import { isAiView } from "./ai-view.js";
import { init } from "./index.js";

afterEach(() => {
  window.name = "";
  window.localStorage.clear();
  document.body.replaceChildren();
});

describe("isAiView", () => {
  it("knows the name the protocol gives the assistant's frame", () => {
    expect(isAiView(window)).toBe(false);
    window.name = AI_VIEW_WINDOW_NAME;
    expect(isAiView(window)).toBe(true);
  });

  it("mounts nothing inside it, even for a Reviewer", () => {
    window.name = AI_VIEW_WINDOW_NAME;
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");
    const specify = init({ projectId: "proj_1", apiOrigin: "https://h.test" });
    expect(document.querySelector("[data-specify-widget]")).toBeNull();
    specify.destroy();
  });
});
