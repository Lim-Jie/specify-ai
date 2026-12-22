import { describe, expect, it } from "vitest";
import { formatTokenPrice, formatTokens, formatUsd } from "./format-usage";

describe("formatUsd", () => {
  it("writes two decimals and thousands", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(0)).toBe("$0.00");
  });

  it("does not round a tiny cost to nothing", () => {
    expect(formatUsd(0.004)).toBe("< $0.01");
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
