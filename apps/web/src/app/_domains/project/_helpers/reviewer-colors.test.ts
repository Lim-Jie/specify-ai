import { describe, expect, it } from "vitest";
import { getReviewerColor, REVIEWER_COLORS } from "./reviewer-colors";

describe("getReviewerColor", () => {
  it("gives every slot a colour of its own, past the end of the list too", () => {
    const slots = Array.from({ length: 1000 }, (_, slot) => slot);

    expect(new Set(slots.map(getReviewerColor)).size).toBe(slots.length);
  });

  it("starts with the listed colours", () => {
    expect(getReviewerColor(0)).toBe(REVIEWER_COLORS[0]);
    expect(getReviewerColor(REVIEWER_COLORS.length)).toMatch(/^oklch\(/);
  });

  it("falls back to a neutral colour without a slot", () => {
    expect(getReviewerColor(null)).toBe("var(--muted)");
  });
});
