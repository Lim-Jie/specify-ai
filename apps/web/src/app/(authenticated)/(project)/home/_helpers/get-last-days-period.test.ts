import { afterEach, describe, expect, it, vi } from "vitest";
import { getLastDaysPeriod } from "./get-last-days-period";

describe("getLastDaysPeriod", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is the whole of today for one day, at any time of it", () => {
    const today = { from: new Date(2026, 11, 28), to: new Date(2026, 11, 29) };

    expect(getLastDaysPeriod(1, new Date(2026, 11, 28))).toEqual(today);
    expect(getLastDaysPeriod(1, new Date(2026, 11, 28, 23, 59, 59))).toEqual(
      today,
    );
  });

  it("counts today among the seven days, across a month and a year", () => {
    expect(getLastDaysPeriod(7, new Date(2027, 0, 3, 9))).toEqual({
      from: new Date(2026, 11, 28),
      to: new Date(2027, 0, 4),
    });
  });

  it("starts the days at midnight where the reader is", () => {
    vi.stubEnv("TZ", "Asia/Kuala_Lumpur");

    // 01:00 on the 29th there, still the 28th in UTC.
    expect(getLastDaysPeriod(7, new Date("2026-12-28T17:00:00Z"))).toEqual({
      from: new Date("2026-12-22T16:00:00Z"),
      to: new Date("2026-12-29T16:00:00Z"),
    });
  });

  it("keeps whole days in a week the clocks change", () => {
    vi.stubEnv("TZ", "America/New_York");

    expect(getLastDaysPeriod(7, new Date("2026-03-10T15:00:00Z"))).toEqual({
      from: new Date("2026-03-04T05:00:00Z"),
      to: new Date("2026-03-11T04:00:00Z"),
    });
  });
});
