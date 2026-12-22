import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getUsageLimitStatus } from "./get-usage-limit-status";

type Db = NonNullable<Parameters<typeof getUsageLimitStatus>[1]>;

const NOW = new Date(2026, 11, 22, 10);

function fakeDb(settings: object | null, sum: object = {}) {
  return {
    usageSettings: { findUnique: vi.fn().mockResolvedValue(settings) },
    voiceUsage: { aggregate: vi.fn().mockResolvedValue({ _sum: sum }) },
  };
}
const run = (db: ReturnType<typeof fakeDb>) =>
  getUsageLimitStatus({ organizationId: "org_1" }, db as unknown as Db);

const limits = {
  billingStartsAt: null,
  costLimitUsd: 25,
  inputTokenLimit: BigInt(5_000_000_000),
  outputTokenLimit: null,
};

describe("getUsageLimitStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds nothing up while no limit is set", async () => {
    const db = fakeDb({ ...limits, costLimitUsd: null, inputTokenLimit: null });
    expect(await run(db)).toBeNull();
    expect(await run(fakeDb(null))).toBeNull();
    expect(db.voiceUsage.aggregate).not.toHaveBeenCalled();
  });

  it("adds up the Organization's month, cached tokens in with tokens in", async () => {
    const db = fakeDb(limits, {
      inputTokens: 10,
      cacheReadTokens: 200,
      cacheCreationTokens: 3000,
      outputTokens: 40,
      apiEquivalentUsd: 1.5,
    });

    expect(await run(db)).toEqual({
      limits: { costUsd: 25, inputTokens: 5_000_000_000, outputTokens: null },
      used: { costUsd: 1.5, inputTokens: 3210, outputTokens: 40 },
      period: {
        from: new Date(2026, 11, 1),
        to: new Date(2027, 0, 1),
      },
    });
    expect(db.voiceUsage.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          project: { organizationId: "org_1" },
          createdAt: { gte: new Date(2026, 11, 1), lt: new Date(2027, 0, 1) },
        },
      }),
    );
  });

  it("counts a month with no usage as nothing used", async () => {
    expect((await run(fakeDb(limits)))?.used).toEqual({
      costUsd: 0,
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it("follows the billing month the Organization set", async () => {
    const db = fakeDb({ ...limits, billingStartsAt: new Date(2026, 9, 15) });
    expect((await run(db))?.period).toEqual({
      from: new Date(2026, 11, 15),
      to: new Date(2027, 0, 15),
    });
  });
});
