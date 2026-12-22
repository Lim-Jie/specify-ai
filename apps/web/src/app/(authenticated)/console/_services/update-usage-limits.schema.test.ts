import { describe, expect, it } from "vitest";
import { UpdateUsageLimitsSchema } from "./update-usage-limits.schema";

const valid = {
  organizationId: "org_1",
  costUsd: 12.5,
  inputTokens: null,
  outputTokens: 1_000_000,
};

describe("UpdateUsageLimitsSchema", () => {
  it("takes an amount, a token count, and an empty limit", () => {
    expect(UpdateUsageLimitsSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ["a zero cost", { costUsd: 0 }],
    ["a part of a token", { inputTokens: 1.5 }],
    ["a negative token count", { outputTokens: -1 }],
  ])("refuses %s", (_, limit) => {
    expect(
      UpdateUsageLimitsSchema.safeParse({ ...valid, ...limit }).success,
    ).toBe(false);
  });
});
