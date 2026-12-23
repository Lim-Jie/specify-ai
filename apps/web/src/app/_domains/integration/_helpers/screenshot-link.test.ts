import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildScreenshotLink, isScreenshotLinkToken } from "./screenshot-link";

const BASE_URL = "https://app.test";

function tokenOf(link: string) {
  return new URL(link).searchParams.get("token") ?? "";
}

describe("screenshot links", () => {
  beforeEach(() => {
    vi.stubEnv("BETTER_AUTH_SECRET", "auth-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("points at the dashboard's screenshot route for the Feedback and the kind", () => {
    const link = new URL(buildScreenshotLink("feedback_1", "after", BASE_URL));

    expect(link.origin).toBe(BASE_URL);
    expect(link.pathname).toBe("/api/feedback/feedback_1/screenshot");
    expect(link.searchParams.get("kind")).toBe("after");
  });

  it("accepts the token it signed", () => {
    const link = buildScreenshotLink("feedback_1", "before", BASE_URL);

    expect(isScreenshotLinkToken("feedback_1", "before", tokenOf(link))).toBe(
      true,
    );
  });

  it.each([
    ["another Feedback", "feedback_2", "before"],
    ["the other screenshot", "feedback_1", "after"],
  ] as const)("refuses the token for %s", (_, feedbackId, kind) => {
    const link = buildScreenshotLink("feedback_1", "before", BASE_URL);

    expect(isScreenshotLinkToken(feedbackId, kind, tokenOf(link))).toBe(false);
  });

  it("refuses a guessed or empty token", () => {
    expect(isScreenshotLinkToken("feedback_1", "before", "")).toBe(false);
    expect(isScreenshotLinkToken("feedback_1", "before", "a".repeat(43))).toBe(
      false,
    );
  });

  it("stops every link when the auth secret changes", () => {
    const link = buildScreenshotLink("feedback_1", "before", BASE_URL);
    vi.stubEnv("BETTER_AUTH_SECRET", "rotated-secret");

    expect(isScreenshotLinkToken("feedback_1", "before", tokenOf(link))).toBe(
      false,
    );
  });
});
