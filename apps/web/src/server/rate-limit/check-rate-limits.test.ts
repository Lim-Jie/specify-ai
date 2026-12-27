import { describe, expect, it, vi } from "vitest";
import type { RateLimitAction } from "./check-rate-limit";
import { checkRateLimits } from "./check-rate-limits";

vi.mock("@workspace/db", () => ({ prisma: {} }));

function limiterThatRefuses(refused?: RateLimitAction) {
  return {
    check: vi.fn((_key: string, action: RateLimitAction) =>
      Promise.resolve({ allowed: action !== refused }),
    ),
    refund: vi.fn(() => Promise.resolve()),
  };
}

const CHECKS: Parameters<typeof checkRateLimits>[0] = [
  ["client", "account"],
  ["client", "account-email-ip"],
  ["address", "account-email-address"],
];

describe("checkRateLimits", () => {
  it("counts a request that every limit allows once in each", async () => {
    const limiter = limiterThatRefuses();

    await expect(checkRateLimits(CHECKS, limiter)).resolves.toBe(true);

    expect(limiter.check.mock.calls).toEqual(CHECKS);
    expect(limiter.refund).not.toHaveBeenCalled();
  });

  it("stops at the first limit spent and gives back what it counted before", async () => {
    const limiter = limiterThatRefuses("account-email-ip");

    await expect(checkRateLimits(CHECKS, limiter)).resolves.toBe(false);

    expect(limiter.check.mock.calls).toEqual(CHECKS.slice(0, 2));
    expect(limiter.refund.mock.calls).toEqual(CHECKS.slice(0, 1));
  });
});
