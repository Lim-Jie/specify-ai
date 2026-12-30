import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listProjectSummaries } from "./list-project-summaries";

type FakeDb = NonNullable<Parameters<typeof listProjectSummaries>[1]>;

const input = {
  organizationId: "org_1",
  from: new Date("2026-12-01T00:00:00Z"),
  to: new Date("2027-01-01T00:00:00Z"),
  userId: "user_1",
};

function project(id: string, feedback: number, reviewers: number) {
  return {
    id,
    name: id,
    siteUrl: `https://${id}.test`,
    _count: { feedback, reviewers },
  };
}

function fakeDb(member: { id: string } | null) {
  return {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    project: {
      findMany: vi
        .fn()
        .mockResolvedValue([project("busy", 4, 2), project("quiet", 0, 0)]),
    },
    voiceUsage: {
      groupBy: vi.fn().mockResolvedValue([
        {
          projectId: "busy",
          _sum: {
            inputTokens: 100,
            outputTokens: 10,
            cacheReadTokens: 50,
            cacheCreationTokens: 5,
            apiEquivalentUsd: 1.5,
          },
          _count: { _all: 4, apiEquivalentUsd: 3 },
        },
      ]),
    },
  } as unknown as FakeDb;
}

describe("listProjectSummaries", () => {
  it("refuses someone outside the Organization", async () => {
    const db = fakeDb(null);

    await expect(listProjectSummaries(input, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(db.project.findMany).not.toHaveBeenCalled();
  });

  it("gives each Project its counts and the month's usage, also one without usage", async () => {
    const db = fakeDb({ id: "member_1" });

    const projects = await listProjectSummaries(input, db);

    expect(projects).toEqual([
      {
        id: "busy",
        name: "busy",
        siteUrl: "https://busy.test",
        feedbackCount: 4,
        reviewerCount: 2,
        tokens: 165,
        cost: 1.5,
        turns: 4,
        unpricedTurns: 1,
      },
      {
        id: "quiet",
        name: "quiet",
        siteUrl: "https://quiet.test",
        feedbackCount: 0,
        reviewerCount: 0,
        tokens: 0,
        cost: 0,
        turns: 0,
        unpricedTurns: 0,
      },
    ]);
    expect(db.voiceUsage.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          project: { organizationId: "org_1" },
          createdAt: { gte: input.from, lt: input.to },
        },
      }),
    );
  });
});
