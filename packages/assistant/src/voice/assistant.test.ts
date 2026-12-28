import { hidePageSecrets } from "@workspace/widget-core";
import { afterEach, expect, it, vi } from "vitest";

import type { AssistantInput } from "../start.js";
import { createAssistant } from "./assistant.js";

afterEach(() => window.history.replaceState(null, "", "/"));

function visitForAMoment(secret: string) {
  window.history.pushState(null, "", `/invite?token=${secret}`);
  window.history.replaceState(null, "", "/");
}

it("knows the secrets the page had before it and while it is there", () => {
  const assistant = createAssistant({
    addStyles: vi.fn(),
    launcher: {},
    position: "bottom-right",
    readPageSecrets: () => [["before-4f1a9c0b", "[redacted]"]],
  } as unknown as AssistantInput);
  visitForAMoment("during-c81e728d");
  assistant.destroy();
  visitForAMoment("after-9b1deb4d");

  expect(
    hidePageSecrets("before-4f1a9c0b during-c81e728d after-9b1deb4d"),
  ).toBe("[redacted] [redacted] after-9b1deb4d");
});
