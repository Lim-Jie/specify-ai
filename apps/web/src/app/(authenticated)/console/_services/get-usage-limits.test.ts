import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getUsageLimits } from "./get-usage-limits";

type FakeDb = NonNullable<Parameters<typeof getUsageLimits>[1]>;

const input = { organizationId: "org_1", userId: "user_1" };

function fakeDb(role: string | null, settings: object | null = null) {
  return {
    member: {
      findFirst: vi.fn().mockResolvedValue(role === null ? null : { role }),
    },
    usageSettings: { findUnique: vi.fn().mockResolvedValue(settings) },
    voiceUsage: {
      aggregate: vi
        .fn()
        .mockResolvedValue({ _sum: { apiEquivalentUsd: 30, outputTokens: 5 } }),
    },
  } as unknown as FakeDb;
}

describe("getUsageLimits", () => {
  it("refuses someone outside the Organization", async () => {
    await expect(getUsageLimits(input, fakeDb(null))).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("has no month to show while no limit is set", async () => {
    expect(await getUsageLimits(input, fakeDb("member"))).toEqual({
      limits: { costUsd: null, inputTokens: null, outputTokens: null },
      month: null,
      canUpdate: false,
    });
  });

  it("says when a limit is reached, and lets an admin change them", async () => {
    const db = fakeDb("admin", {
      billingStartsAt: null,
      costLimitUsd: 30,
      inputTokenLimit: null,
      outputTokenLimit: BigInt(100),
    });

    const { limits, month, canUpdate } = await getUsageLimits(input, db);

    expect(limits).toEqual({
      costUsd: 30,
      inputTokens: null,
      outputTokens: 100,
    });
    expect(month).toMatchObject({
      used: { costUsd: 30, inputTokens: 0, outputTokens: 5 },
      isReached: true,
    });
    expect(canUpdate).toBe(true);
  });
});
