import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { getUsageOverview } from "./get-usage-overview";

type FakeDb = NonNullable<Parameters<typeof getUsageOverview>[1]>;

const input = {
  organizationId: "org_1",
  from: new Date("2026-12-01T00:00:00Z"),
  to: new Date("2027-01-01T00:00:00Z"),
  timeZone: "UTC",
  userId: "user_1",
};

function turn(projectId: string, apiEquivalentUsd: number) {
  return {
    projectId,
    createdAt: new Date("2026-12-19T10:00:00Z"),
    model: "claude-opus-5-5",
    inputTokens: 100,
    outputTokens: 10,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    apiEquivalentUsd,
  };
}

function project(id: string) {
  return {
    id,
    name: id,
    domain: `${id}.test`,
    _count: { feedback: 1, reviewers: 2 },
  };
}

function fakeDb(member: { id: string } | null, turns: unknown[] = []) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    voiceUsage: { findMany: vi.fn().mockResolvedValue(turns) },
    project: {
      findMany: vi.fn().mockResolvedValue([project("busy"), project("quiet")]),
    },
    // None saved: the default rate applies.
    usageSettings: { findUnique: vi.fn().mockResolvedValue(null) },
  } as unknown as FakeDb;
}

describe("getUsageOverview", () => {
  it("refuses someone outside the Organization", async () => {
    const db = fakeDb(null);

    await expect(getUsageOverview(input, db)).rejects.toThrow(ForbiddenError);
    expect(db.voiceUsage.findMany).not.toHaveBeenCalled();
  });

  it("adds up the month, each day and each Project, also one without usage", async () => {
    const db = fakeDb({ id: "member_1" }, [turn("busy", 1), turn("busy", 2)]);

    const { usage, days, projects, usdToMyr } = await getUsageOverview(
      input,
      db,
    );

    expect(usage.turns).toBe(2);
    expect(usage.cost).toBeCloseTo(3 * usdToMyr);
    expect(days).toHaveLength(31);
    expect(days.find(({ day }) => day === "2026-12-19")?.cost).toBeCloseTo(
      3 * usdToMyr,
    );
    expect(projects).toEqual([
      expect.objectContaining({ id: "busy", tokens: 220, reviewerCount: 2 }),
      expect.objectContaining({ id: "quiet", tokens: 0, cost: 0 }),
    ]);
    expect(projects[0]?.cost).toBeCloseTo(3 * usdToMyr);
  });
});
