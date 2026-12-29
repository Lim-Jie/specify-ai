import { listBillingPeriods } from "@/app/_domains/voice/_helpers/billing-periods";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors/domain-errors";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLastDaysPeriod } from "../_helpers/get-last-days-period";
import { getProjectUsage } from "./get-project-usage";

type FakeDb = NonNullable<Parameters<typeof getProjectUsage>[1]>;

const input = {
  projectId: "project_1",
  from: new Date("2026-12-01T00:00:00Z"),
  to: new Date("2027-01-01T00:00:00Z"),
  timeZone: "UTC",
  userId: "user_1",
};

function turn(createdAt: string, apiEquivalentUsd = 1) {
  return {
    createdAt: new Date(createdAt),
    model: "claude-opus-5-5",
    inputTokens: 40,
    outputTokens: 10,
    cacheReadTokens: 60,
    cacheCreationTokens: 0,
    apiEquivalentUsd,
  };
}

function fakeDb({
  project = { organizationId: "org_1" },
  member = { id: "member_1" },
  turns = [
    turn("2026-12-19T10:00:00Z"),
    turn("2026-12-19T11:00:00Z"),
    turn("2026-12-20T10:00:00Z"),
  ],
}: {
  project?: { organizationId: string } | null;
  member?: { id: string } | null;
  turns?: ReturnType<typeof turn>[];
} = {}) {
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    voiceUsage: {
      findMany: vi.fn(
        ({ where }: { where: { createdAt: { gte: Date; lt: Date } } }) => {
          const { gte, lt } = where.createdAt;
          return Promise.resolve(
            turns.filter(({ createdAt }) => createdAt >= gte && createdAt < lt),
          );
        },
      ),
    },
  } as unknown as FakeDb;
}

describe("getProjectUsage", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses someone outside the Organization of the Project", async () => {
    const db = fakeDb({ member: null });

    await expect(getProjectUsage(input, db)).rejects.toThrow(ForbiddenError);
    expect(db.voiceUsage.findMany).not.toHaveBeenCalled();
  });

  it("refuses a Project that is gone and a time zone nobody knows", async () => {
    await expect(
      getProjectUsage(input, fakeDb({ project: null })),
    ).rejects.toThrow(NotFoundError);
    await expect(
      getProjectUsage({ ...input, timeZone: "Nowhere" }, fakeDb()),
    ).rejects.toThrow(BadRequestError);
  });

  it("adds up the month and each of its days, cached tokens included", async () => {
    const db = fakeDb();

    const { usage, days } = await getProjectUsage(input, db);

    expect(db.voiceUsage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: "project_1",
          createdAt: { gte: input.from, lt: input.to },
        },
      }),
    );
    expect(usage).toMatchObject({
      inputTokens: 300,
      outputTokens: 30,
      cost: 3,
    });
    expect(days).toHaveLength(31);
    expect(days.filter((day) => day.inputTokens > 0)).toMatchObject([
      { day: "2026-12-19", cost: 2, inputTokens: 200, outputTokens: 20 },
      { day: "2026-12-20", cost: 1, inputTokens: 100, outputTokens: 10 },
    ]);
  });

  it("costs the same for today and the past 7 days as those days of the month", async () => {
    const timeZone = "Asia/Kuala_Lumpur";
    vi.stubEnv("TZ", timeZone);
    // 01:00 on the 29th there, still the 28th in UTC.
    const now = new Date("2026-12-28T17:00:00Z");
    const db = fakeDb({
      turns: [
        turn("2026-12-22T15:59:59Z", 1), // the end of the 22nd
        turn("2026-12-22T16:00:00Z", 2), // the start of the 23rd
        turn("2026-12-28T15:59:59Z", 4), // the end of the 28th
        turn("2026-12-28T16:00:00Z", 8), // the start of the 29th
      ],
    });
    const costOf = async (days: number) => {
      const period = getLastDaysPeriod(days, now);
      const { usage } = await getProjectUsage(
        { ...input, ...period, timeZone },
        db,
      );
      return usage.cost;
    };

    const [month] = listBillingPeriods({
      startsAt: null,
      firstUsageAt: null,
      now,
    });
    const { days } = await getProjectUsage(
      { ...input, ...month, timeZone },
      db,
    );
    const upToToday = days.filter(({ day }) => day <= "2026-12-29");
    const sumOfLast = (count: number) =>
      upToToday.slice(-count).reduce((sum, { cost }) => sum + cost, 0);

    expect(await costOf(1)).toBe(8);
    expect(sumOfLast(1)).toBe(8);
    expect(await costOf(7)).toBe(14);
    expect(sumOfLast(7)).toBe(14);
  });
});
