import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { getReviewerUsage } from "./get-reviewer-usage";

type FakeDb = NonNullable<Parameters<typeof getReviewerUsage>[1]>;

const input = { reviewerId: "reviewer_1", period: null, userId: "user_1" };

function fakeDb({
  reviewer = { project: { organizationId: "org_1" } },
  member = { id: "member_1" },
}: {
  reviewer?: { project: { organizationId: string } } | null;
  member?: { id: string } | null;
} = {}) {
  return {
    reviewer: { findUnique: vi.fn().mockResolvedValue(reviewer) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    usageSettings: { findUnique: vi.fn().mockResolvedValue({ usdToMyr: 4 }) },
    voiceUsage: {
      groupBy: vi.fn().mockResolvedValue([
        {
          model: "claude-opus-5-5",
          _count: { _all: 2 },
          _sum: {
            inputTokens: 1_000_000,
            outputTokens: 100_000,
            cacheReadTokens: 0,
            cacheCreationTokens: 0,
            apiEquivalentUsd: 6,
          },
        },
      ]),
    },
  } as unknown as FakeDb;
}

describe("getReviewerUsage", () => {
  it("reports an unknown Reviewer as not found", async () => {
    await expect(
      getReviewerUsage(input, fakeDb({ reviewer: null })),
    ).rejects.toThrow(NotFoundError);
  });

  it("refuses someone outside the Project's Organization", async () => {
    const db = fakeDb({ member: null });

    await expect(getReviewerUsage(input, db)).rejects.toThrow(ForbiddenError);
    expect(db.voiceUsage.groupBy).not.toHaveBeenCalled();
  });

  it("prices the tokens in and out at the Organization's rate", async () => {
    const { usage, usdToMyr } = await getReviewerUsage(input, fakeDb());

    expect(usdToMyr).toBe(4);
    expect(usage).toMatchObject({
      turns: 2,
      inputTokens: 1_000_000,
      outputTokens: 100_000,
    });
    expect(usage.inputCost).toBeCloseTo(16);
    expect(usage.outputCost).toBeCloseTo(8);
    expect(usage.cost).toBeCloseTo(24);
  });

  it("leaves the end of a period out of it", async () => {
    const db = fakeDb();
    const from = new Date("2026-12-01T00:00:00Z");
    const to = new Date("2027-01-01T00:00:00Z");

    await getReviewerUsage({ ...input, period: { from, to } }, db);

    expect(db.voiceUsage.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          conversation: { reviewerId: "reviewer_1" },
          createdAt: { gte: from, lt: to },
        },
      }),
    );
  });
});
