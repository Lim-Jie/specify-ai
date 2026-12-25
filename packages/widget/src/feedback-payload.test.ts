import type * as WidgetCore from "@workspace/widget-core";
import type { SelectionGeometry } from "@workspace/widget-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFeedbackPayload } from "./feedback-payload.js";

// The core helpers read a real DOM and navigator, which the node environment
// lacks. The rest, such as the address redaction, is the real one.
vi.mock("@workspace/widget-core", async (importOriginal) => ({
  ...(await importOriginal<typeof WidgetCore>()),
  generateSelectors: () => ({ best: "#target", strategies: {} }),
  captureElementContext: () => ({
    elementDescription: "<h1>",
    nearbyText: "Pricing",
  }),
  getBrowserInfo: () => ({ browserName: "Chrome" }),
}));

const geometry: SelectionGeometry = {
  viewport: { width: 1280, height: 720 },
  element: { left: 40, top: 100, width: 200, height: 40 },
  click: { x: 90, y: 120 },
};

// The element has scrolled since the Selection: submit-time reads differ from the geometry.
function scrolledElement() {
  const root = {} as Element;
  return {
    ownerDocument: { documentElement: root, defaultView: null },
    parentElement: root,
    getBoundingClientRect: () => ({
      left: 40,
      top: -300,
      width: 200,
      height: 40,
    }),
  } as unknown as Element;
}

describe("buildFeedbackPayload", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: { href: "https://example.com/page" },
      scrollX: 0,
      scrollY: 400,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the Selection geometry unchanged under the selection metadata key", () => {
    const payload = buildFeedbackPayload({
      comment: "Misaligned",
      element: scrolledElement(),
      pinPoint: { x: 90, y: 120 },
      selection: geometry,
      diagnosticTrail: undefined,
      customMetadata: undefined,
    });

    expect(payload.metadata?.selection).toEqual(geometry);
    expect(payload.metadata).toMatchObject({
      elementDescription: "<h1>",
      pinAnchor: expect.any(Object),
      pinPlacement: expect.any(Object),
    });
  });

  it("hides the secret in the address of the page", () => {
    vi.stubGlobal("window", {
      location: { href: "https://example.com/invite?invite_token=abc&team=7" },
      scrollX: 0,
      scrollY: 0,
    });
    const payload = buildFeedbackPayload({
      comment: "Misaligned",
      element: scrolledElement(),
      pinPoint: { x: 90, y: 120 },
      selection: geometry,
      diagnosticTrail: undefined,
      customMetadata: undefined,
    });

    expect(payload.pageUrl).toBe(
      "https://example.com/invite?invite_token=%5Bredacted%5D&team=7",
    );
  });

  it("says when the Screenshot marks the Selection itself", () => {
    const input = {
      comment: "Misaligned",
      element: scrolledElement(),
      pinPoint: { x: 90, y: 120 },
      selection: geometry,
      diagnosticTrail: undefined,
      customMetadata: undefined,
    };
    expect(buildFeedbackPayload(input).metadata).not.toHaveProperty(
      "screenshotFocused",
    );
    expect(
      buildFeedbackPayload({ ...input, isScreenshotFocused: true }).metadata,
    ).toHaveProperty("screenshotFocused", true);
  });

  it("sends an area with its container's context, without click coordinates or nearby text", () => {
    const area: SelectionGeometry = {
      viewport: { width: 1280, height: 720 },
      area: { left: 60, top: 110, width: 120, height: 20 },
    };
    const payload = buildFeedbackPayload({
      comment: "Gap too wide",
      element: scrolledElement(),
      pinPoint: { x: 60, y: 110 },
      selection: area,
      diagnosticTrail: undefined,
      customMetadata: undefined,
    });

    expect(payload.selector).toBe("#target");
    expect(payload).not.toHaveProperty("clickX");
    expect(payload).not.toHaveProperty("clickY");
    expect(payload.metadata).not.toHaveProperty("nearbyText");
    expect(payload.metadata).toMatchObject({
      elementDescription: "<h1>",
      selection: area,
      pinAnchor: expect.any(Object),
      pinPlacement: expect.any(Object),
    });
  });
});
