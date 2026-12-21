import { describe, expect, it } from "vitest";
import { getLatestDate } from "./get-latest-date";

const earlier = new Date("2026-12-01T00:00:00Z");
const later = new Date("2026-12-02T00:00:00Z");

describe("getLatestDate", () => {
  it("is the later one, whichever side it is on", () => {
    expect(getLatestDate(earlier, later)).toBe(later);
    expect(getLatestDate(later, earlier)).toBe(later);
  });

  it("is the only one there is, or none", () => {
    expect(getLatestDate(null, earlier)).toBe(earlier);
    expect(getLatestDate(earlier, null)).toBe(earlier);
    expect(getLatestDate(null, null)).toBeNull();
  });
});
