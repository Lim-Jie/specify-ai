import { describe, expect, it } from "vitest";
import { formatRinggit, formatTokens } from "./format-usage";

// Intl puts a no-break space after the currency.
const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("formatRinggit", () => {
  it("writes two decimals and thousands", () => {
    expect(plain(formatRinggit(1234.5))).toBe("RM 1,234.50");
    expect(plain(formatRinggit(0))).toBe("RM 0.00");
  });

  it("does not round a tiny cost to nothing", () => {
    expect(plain(formatRinggit(0.004))).toBe("< RM 0.01");
  });
});

describe("formatTokens", () => {
  it("shortens large counts", () => {
    expect(formatTokens(950)).toBe("950");
    expect(formatTokens(2_845_123)).toBe("2.8M");
  });
});
