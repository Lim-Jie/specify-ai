import { describe, expect, it } from "vitest";
import { decideVoiceAllowance } from "./decide-voice-allowance";

const NOW = new Date("2026-03-03T10:00:00.000Z");
const LATER = "2026-03-03T14:05:00.000Z";
const EARLIER = "2026-03-03T09:59:00.000Z";

const facts = { dailyTurnLimit: 300, turnsToday: 0, planUsage: null, now: NOW };
const rejected = (
  ...windows: { name: string; utilization: number; resetsAt: string | null }[]
) => ({ ...facts, planUsage: { status: "rejected" as const, windows } });

describe("decideVoiceAllowance", () => {
  it.each([
    [299, 300, true],
    [300, 300, false],
    [5000, null, true],
  ])(
    "with %i turns today and a limit of %s",
    (turnsToday, dailyTurnLimit, allowed) => {
      expect(
        decideVoiceAllowance({ ...facts, turnsToday, dailyTurnLimit }).allowed,
      ).toBe(allowed);
    },
  );

  it("refuses until the plan resets, and says when", () => {
    expect(
      decideVoiceAllowance(
        rejected({ name: "five_hour", utilization: 1, resetsAt: LATER }),
      ),
    ).toEqual({
      allowed: false,
      code: "SUBSCRIPTION_LIMIT_REACHED",
      reason:
        "The assistant has reached its usage limit. Try again after 14:05 UTC.",
    });
  });

  it("names the day when the reset is not today", () => {
    expect(
      decideVoiceAllowance(
        rejected({
          name: "seven_day",
          utilization: 1,
          resetsAt: "2026-03-05T07:00:00.000Z",
        }),
      ).reason,
    ).toContain("07:00 UTC on Mar 5");
  });

  it("allows again once the reached window has reset", () => {
    expect(
      decideVoiceAllowance(
        rejected(
          { name: "five_hour", utilization: 1, resetsAt: EARLIER },
          // Half used, so its later reset must not hold anything back.
          { name: "seven_day", utilization: 0.5, resetsAt: LATER },
        ),
      ).allowed,
    ).toBe(true);
  });

  it("does not stay refused when Claude gave no reset", () => {
    expect(
      decideVoiceAllowance(
        rejected({ name: "five_hour", utilization: 1, resetsAt: null }),
      ).allowed,
    ).toBe(true);
    expect(decideVoiceAllowance(rejected()).allowed).toBe(true);
  });

  it("allows a plan that is only close to its limit", () => {
    expect(
      decideVoiceAllowance({
        ...facts,
        planUsage: {
          status: "allowed_warning",
          windows: [{ name: "five_hour", utilization: 0.95, resetsAt: LATER }],
        },
      }).allowed,
    ).toBe(true);
  });
});
