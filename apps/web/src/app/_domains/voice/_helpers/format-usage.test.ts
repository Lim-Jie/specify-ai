import { describe, expect, it } from "vitest";
import {
  describeUnpriced,
  formatCost,
  formatTokenPrice,
  formatTokens,
  formatUsd,
} from "./format-usage";

describe("formatUsd", () => {
  it("writes two decimals and thousands", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(0)).toBe("$0.00");
  });

  it("does not round a tiny cost to nothing", () => {
    expect(formatUsd(0.004)).toBe("< $0.01");
  });
});

describe("formatCost", () => {
  it.each([
    [{ cost: 2, turns: 3, unpricedTurns: 0 }, "$2.00"],
    [{ cost: 2, turns: 3, unpricedTurns: 1 }, "$2.00+"],
    [{ cost: 0, turns: 3, unpricedTurns: 3 }, "Unknown"],
    [{ cost: 0, turns: 0, unpricedTurns: 0 }, "$0.00"],
  ])("writes %j as %s", (usage, expected) => {
    expect(formatCost(usage)).toBe(expected);
  });
});

describe("describeUnpriced", () => {
  it("says how much a cost leaves out, and nothing for a full one", () => {
    expect(describeUnpriced({ unpricedTurns: 0 })).toBeNull();
    expect(describeUnpriced({ unpricedTurns: 1 })).toContain("1 answer,");
    expect(describeUnpriced({ unpricedTurns: 1200 })).toContain(
      "1,200 answers,",
    );
  });
});

describe("formatTokenPrice", () => {
  it("drops the cents of a whole price and keeps them otherwise", () => {
    expect(formatTokenPrice(4)).toBe("$4");
    expect(formatTokenPrice(0.2)).toBe("$0.20");
    expect(formatTokenPrice(0.01)).toBe("$0.01");
  });
});

describe("formatTokens", () => {
  it("shortens large counts", () => {
    expect(formatTokens(950)).toBe("950");
    expect(formatTokens(2_845_123)).toBe("2.8M");
  });
});
