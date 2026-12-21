import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { getProjectUsage } from "./get-project-usage";

type FakeDb = NonNullable<Parameters<typeof getProjectUsage>[1]>;

const input = {
  projectId: "project_1",
  from: new Date("2026-12-01T00:00:00Z"),
  to: new Date("2027-01-01T00:00:00Z"),
  timeZone: "UTC",
  userId: "user_1",
};

function turn(createdAt: string) {
  return {
    createdAt: new Date(createdAt),
    model: "claude-opus-5-5",
    inputTokens: 40,
    outputTokens: 10,
    cacheReadTokens: 60,
    cacheCreationTokens: 0,
    apiEquivalentUsd: 1,
  };
}

function fakeDb({
  project = { organizationId: "org_1" },
  member = { id: "member_1" },
}: {
  project?: { organizationId: string } | null;
  member?: { id: string } | null;
} = {}) {
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    voiceUsage: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          turn("2026-12-19T10:00:00Z"),
          turn("2026-12-19T11:00:00Z"),
          turn("2026-12-20T10:00:00Z"),
        ]),
    },
    usageSettings: { findUnique: vi.fn().mockResolvedValue({ usdToMyr: 4 }) },
  } as unknown as FakeDb;
}

describe("getProjectUsage", () => {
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
      cost: 12,
    });
    expect(days).toHaveLength(31);
    expect(days.filter((day) => day.inputTokens > 0)).toEqual([
      { day: "2026-12-19", cost: 8, inputTokens: 200, outputTokens: 20 },
      { day: "2026-12-20", cost: 4, inputTokens: 100, outputTokens: 10 },
    ]);
  });
});
