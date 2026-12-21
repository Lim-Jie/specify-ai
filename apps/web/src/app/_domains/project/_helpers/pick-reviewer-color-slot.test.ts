import { describe, expect, it } from "vitest";
import { pickReviewerColorSlot } from "./pick-reviewer-color-slot";

const first = () => 0;
const last = () => 0.999;

describe("pickReviewerColorSlot", () => {
  it("never picks a slot that is taken", () => {
    const taken: number[] = [];
    for (let count = 0; count < 100; count += 1) {
      const slot = pickReviewerColorSlot(taken);
      expect(taken).not.toContain(slot);
      taken.push(slot);
    }
  });

  it("picks at random among the most distinct colours that are free", () => {
    expect(pickReviewerColorSlot([0, 1], first)).toBe(2);
    expect(pickReviewerColorSlot([0, 1], last)).toBe(3);
  });

  it("moves on to the next colours once the first are taken", () => {
    expect(pickReviewerColorSlot([0, 1, 2, 3], first)).toBe(4);
  });

  it("ignores a Reviewer without a colour", () => {
    expect(pickReviewerColorSlot([null], first)).toBe(0);
  });
});
