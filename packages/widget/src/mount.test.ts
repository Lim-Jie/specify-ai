// @vitest-environment jsdom
import { readPageSecrets } from "@workspace/widget-core";
import type { FeedbackClient } from "@workspace/widget-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { mountWidget } from "./mount.js";
import { validateDisplayOptions } from "./options.js";
import type { LoadRecorder, RecorderModule } from "./recorder/contract.js";
import { createToolbar } from "./toolbar.js";

beforeEach(() => {
  // Not in jsdom.
  Object.assign(ShadowRoot.prototype, { adoptedStyleSheets: [] });
  vi.stubGlobal(
    "CSSStyleSheet",
    class {
      replaceSync() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function visitForAMoment(secret: string) {
  window.history.pushState(null, "", `/invite?token=${secret}`);
  window.history.replaceState(null, "", "/");
}

it("tells the recorder the secrets the page had before it came, and learns none once destroyed", async () => {
  const validation = validateDisplayOptions({
    apiOrigin: "https://hub.test",
    captureDiagnostics: false,
  });
  if (!validation.valid) throw new Error("The options are wrong.");
  const startRecording = vi.fn<RecorderModule["startRecording"]>(() => ({
    take: () => Promise.resolve(null),
    resume: vi.fn(),
    narrate: () => null,
    stop: vi.fn(),
  }));
  let arrive = (_: unknown) => {};
  const recorder = new Promise((resolve) => (arrive = resolve));
  const widget = mountWidget({
    options: validation.options,
    client: {
      getFeedback: () => Promise.resolve([]),
    } as unknown as FeedbackClient,
    reviewerToken: "token",
    branding: false,
    loadRecorder: (() => recorder) as LoadRecorder,
    narratedRecording: null,
    narratedTakesPart: false,
    createToolbar,
    isSelectionFocused: () => false,
    showElsewhere: () => false,
  });

  visitForAMoment("4f1a9c0be27d");
  arrive({ startRecording });
  await vi.waitFor(() => expect(startRecording).toHaveBeenCalledOnce());
  const read = startRecording.mock.calls[0]?.[0];
  expect(read?.()).toContainEqual(["4f1a9c0be27d", "[redacted]"]);

  widget.destroy();
  visitForAMoment("c81e728d9d4c");
  expect(JSON.stringify(readPageSecrets())).not.toContain("c81e728d9d4c");
});
