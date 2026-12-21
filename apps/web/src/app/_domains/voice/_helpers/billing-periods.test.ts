import { describe, expect, it } from "vitest";
import { formatBillingPeriod, listBillingPeriods } from "./billing-periods";

describe("listBillingPeriods", () => {
  it("lists each month from the first usage to now, newest first", () => {
    expect(
      listBillingPeriods({
        startsAt: new Date(2026, 9, 5, 14, 30),
        firstUsageAt: new Date(2026, 9, 20),
        now: new Date(2026, 11, 21),
      }),
    ).toEqual([
      { from: new Date(2026, 11, 5, 14, 30), to: new Date(2027, 0, 5, 14, 30) },
      {
        from: new Date(2026, 10, 5, 14, 30),
        to: new Date(2026, 11, 5, 14, 30),
      },
      { from: new Date(2026, 9, 5, 14, 30), to: new Date(2026, 10, 5, 14, 30) },
    ]);
  });

  it("starts a new month at the time of the start, not at midnight", () => {
    const startsAt = new Date(2026, 10, 5, 14, 30);
    const currentAt = (now: Date) =>
      listBillingPeriods({ startsAt, firstUsageAt: null, now })[0].from;

    expect(currentAt(new Date(2026, 11, 5, 14, 29))).toEqual(startsAt);
    expect(currentAt(new Date(2026, 11, 5, 14, 30))).toEqual(
      new Date(2026, 11, 5, 14, 30),
    );
  });

  it("comes back to the 31st after a shorter month", () => {
    const starts = listBillingPeriods({
      startsAt: new Date(2026, 0, 31),
      firstUsageAt: new Date(2026, 1, 1),
      now: new Date(2026, 3, 1),
    }).map(({ from }) => from);

    expect(starts).toEqual([
      new Date(2026, 2, 31),
      new Date(2026, 1, 28),
      new Date(2026, 0, 31),
    ]);
  });

  it("keeps the usage from before a start, and takes a start still to come", () => {
    const periods = listBillingPeriods({
      startsAt: new Date(2027, 0, 15),
      firstUsageAt: new Date(2026, 10, 20),
      now: new Date(2026, 11, 21),
    });

    expect(periods).toEqual([
      { from: new Date(2026, 11, 15), to: new Date(2027, 0, 15) },
      { from: new Date(2026, 10, 15), to: new Date(2026, 11, 15) },
    ]);
  });

  it("is the calendar month while no start is set", () => {
    expect(
      listBillingPeriods({
        startsAt: null,
        firstUsageAt: null,
        now: new Date(2026, 11, 21, 9),
      }),
    ).toEqual([{ from: new Date(2026, 11, 1), to: new Date(2027, 0, 1) }]);
  });
});

describe("formatBillingPeriod", () => {
  it("names the last day that counts", () => {
    expect(
      formatBillingPeriod({
        from: new Date(2026, 11, 1),
        to: new Date(2027, 0, 1),
      }),
    ).toBe("Dec 1 to Dec 31, 2026");
  });

  it("adds the time when the month does not start at midnight", () => {
    expect(
      formatBillingPeriod({
        from: new Date(2026, 11, 5, 14, 30),
        to: new Date(2027, 0, 5, 14, 30),
      }),
    ).toBe("Dec 5, 2:30 PM to Jan 5, 2027, 2:30 PM");
  });
});
