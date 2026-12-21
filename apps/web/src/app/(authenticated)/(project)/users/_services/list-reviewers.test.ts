import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listReviewers } from "./list-reviewers";

type FakeDb = NonNullable<Parameters<typeof listReviewers>[1]>;

type FakeReviewer = {
  id: string;
  name: string;
  token: string;
  isActive: boolean;
  createdAt: Date;
  videoId: string | null;
  colorSlot: number | null;
  feedback: { createdAt: Date }[];
  _count: { feedback: number };
};

function reviewer(id: string, videoId: string | null): FakeReviewer {
  return {
    id,
    name: id,
    token: `token_${id}`,
    isActive: true,
    createdAt: new Date("2026-11-01T00:00:00Z"),
    videoId,
    colorSlot: 0,
    feedback: [],
    _count: { feedback: 0 },
  };
}

// Applies the `videoId` filter of the query, as the database would.
function fakeDb(
  membership: { id: string } | null,
  reviewers: FakeReviewer[],
  talks: { conversations?: unknown[]; usage?: unknown[] } = {},
) {
  return {
    voiceConversation: {
      findMany: vi.fn().mockResolvedValue(talks.conversations ?? []),
    },
    voiceUsage: { groupBy: vi.fn().mockResolvedValue(talks.usage ?? []) },
    usageSettings: {
      findUnique: vi.fn().mockResolvedValue({ usdToMyr: 4 }),
    },
    project: {
      findUnique: vi.fn().mockResolvedValue({
        id: "project_1",
        organizationId: "org_1",
        domain: "example.com",
      }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    reviewer: {
      findMany: vi.fn(({ where }: { where: { videoId?: null } }) =>
        Promise.resolve(
          reviewers.filter((r) =>
            "videoId" in where ? r.videoId === where.videoId : true,
          ),
        ),
      ),
    },
  } as unknown as FakeDb;
}

const input = { projectId: "project_1", userId: "user_1" };

describe("listReviewers", () => {
  it("refuses a caller who is not a member of the project's organization", async () => {
    await expect(listReviewers(input, fakeDb(null, []))).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
  });

  it("lists Widget Reviewers and leaves out Reviewers of a Share link", async () => {
    const db = fakeDb({ id: "member_1" }, [
      reviewer("widget_reviewer", null),
      reviewer("video_reviewer", "video_1"),
    ]);

    const result = await listReviewers(input, db);

    expect(result.map((r) => r.id)).toEqual(["widget_reviewer"]);
  });

  it("never returns the stored token hash, on its own or in a link", async () => {
    const db = fakeDb({ id: "member_1" }, [reviewer("widget_reviewer", null)]);

    const result = await listReviewers(input, db);

    expect(JSON.stringify(result)).not.toContain("token_widget_reviewer");
  });

  it("shows what each one did last and what they cost, in ringgit", async () => {
    const commentedAt = new Date("2026-12-01T00:00:00Z");
    const talkedAt = new Date("2026-12-02T00:00:00Z");
    const db = fakeDb(
      { id: "member_1" },
      [
        {
          ...reviewer("talker", null),
          feedback: [{ createdAt: commentedAt }],
        },
        reviewer("silent", null),
      ],
      {
        conversations: [
          { id: "talk_1", reviewerId: "talker", lastActivityAt: talkedAt },
        ],
        usage: [{ conversationId: "talk_1", _sum: { apiEquivalentUsd: 1.5 } }],
      },
    );

    await expect(listReviewers(input, db)).resolves.toMatchObject([
      { id: "talker", conversationCount: 1, cost: 6, lastActiveAt: talkedAt },
      { id: "silent", conversationCount: 0, cost: 0, lastActiveAt: null },
    ]);
  });
});
