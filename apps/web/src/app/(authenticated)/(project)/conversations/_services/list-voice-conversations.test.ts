import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { listVoiceConversations } from "./list-voice-conversations";

type Db = NonNullable<Parameters<typeof listVoiceConversations>[1]>;

const input = {
  projectId: "project_1",
  reviewerId: null,
  limit: 2,
  userId: "user_1",
};
const dana = { id: "reviewer_1", name: "Dana", colorSlot: 3 };
const row = (id: string, words: string[]) => ({
  id,
  lastActivityAt: new Date("2026-03-03T10:00:00.000Z"),
  reviewer: { name: "Dana", colorSlot: 3 },
  messages: words.map((text) => ({ text })),
  _count: { messages: 4, feedback: 1 },
});

function fakeDb(member: unknown, rows: unknown[] = []) {
  const findMany = vi.fn().mockResolvedValue(rows);
  const db = {
    project: {
      findUnique: vi.fn().mockResolvedValue({ organizationId: "org_1" }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    voiceConversation: { findMany },
    reviewer: { findMany: vi.fn().mockResolvedValue([dana]) },
  } as unknown as Db;
  return { db, findMany };
}

describe("listVoiceConversations", () => {
  it("refuses someone outside the Project's Organization", async () => {
    const { db, findMany } = fakeDb(null);
    await expect(listVoiceConversations(input, db)).rejects.toThrow(
      ForbiddenError,
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it("says when there are more than it was asked for", async () => {
    const { db } = fakeDb({ id: "member_1" }, [
      row("a", ["Hello"]),
      row("b", []),
      row("c", []),
    ]);
    const { conversations, hasMore } = await listVoiceConversations(input, db);

    expect(hasMore).toBe(true);
    expect(conversations).toEqual([
      expect.objectContaining({
        id: "a",
        firstWords: "Hello",
        messageCount: 4,
        feedbackCount: 1,
      }),
      expect.objectContaining({ id: "b", firstWords: null }),
    ]);
  });

  it("narrows to one Reviewer and still names everyone to choose from", async () => {
    const { db, findMany } = fakeDb({ id: "member_1" });
    const { conversations, reviewers } = await listVoiceConversations(
      { ...input, reviewerId: "reviewer_2" },
      db,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: "project_1", reviewerId: "reviewer_2" },
      }),
    );
    expect(conversations).toEqual([]);
    expect(reviewers).toEqual([dana]);
  });
});
