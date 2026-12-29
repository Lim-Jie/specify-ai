import { generateReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listReviewers } from "./list-reviewers";

type FakeDb = NonNullable<Parameters<typeof listReviewers>[1]>;

type FakeReviewer = {
  id: string;
  name: string;
  token: string;
  pinHash: string | null;
  pinEncrypted: string | null;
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
    pinHash: null,
    pinEncrypted: null,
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
    project: {
      findUnique: vi.fn().mockResolvedValue({
        id: "project_1",
        organizationId: "org_1",
        siteUrl: "https://example.com",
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

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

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

  it("shows each PIN, and never the stored hashes", async () => {
    const { pin, hash, encrypted } = generateReviewerPin();
    const db = fakeDb({ id: "member_1" }, [
      {
        ...reviewer("with_pin", null),
        pinHash: hash,
        pinEncrypted: encrypted,
      },
      reviewer("before_pins", null),
    ]);

    const result = await listReviewers(input, db);

    expect(result.map((r) => r.pin)).toEqual([pin, null]);
    for (const stored of ["token_with_pin", hash, encrypted]) {
      expect(JSON.stringify(result)).not.toContain(stored);
    }
  });

  it("shows what each one did last and what they cost, in US dollars", async () => {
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
        usage: [
          {
            conversationId: "talk_1",
            _sum: { apiEquivalentUsd: 1.5 },
            _count: { _all: 3, apiEquivalentUsd: 2 },
          },
        ],
      },
    );

    await expect(listReviewers(input, db)).resolves.toMatchObject([
      {
        id: "talker",
        conversationCount: 1,
        cost: 1.5,
        unpricedTurns: 1,
        lastActiveAt: talkedAt,
      },
      {
        id: "silent",
        conversationCount: 0,
        cost: 0,
        unpricedTurns: 0,
        lastActiveAt: null,
      },
    ]);
  });
});
