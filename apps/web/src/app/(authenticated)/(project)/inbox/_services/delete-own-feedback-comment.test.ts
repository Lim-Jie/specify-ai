import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { deleteOwnFeedbackComment } from "./delete-own-feedback-comment";

type FakeDb = NonNullable<Parameters<typeof deleteOwnFeedbackComment>[1]>;

function fakeDb(member: { id: string } | null, updated: number) {
  return {
    feedback: {
      findUnique: vi.fn().mockResolvedValue({
        id: "feedback_1",
        project: { organizationId: "org_1" },
      }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    feedbackComment: {
      updateMany: vi.fn().mockResolvedValue({ count: updated }),
    },
  } as unknown as FakeDb;
}

const input = {
  feedbackId: "feedback_1",
  commentId: "comment_1",
  userId: "user_1",
};

describe("deleteOwnFeedbackComment", () => {
  it("refuses a caller who is not a member of the organization", async () => {
    const db = fakeDb(null, 1);

    await expect(deleteOwnFeedbackComment(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.feedbackComment.updateMany).not.toHaveBeenCalled();
  });

  it("clears only the member's own comment, keeping its row", async () => {
    const db = fakeDb({ id: "member_1" }, 1);

    await deleteOwnFeedbackComment(input, db);

    expect(db.feedbackComment.updateMany).toHaveBeenCalledWith({
      where: {
        id: "comment_1",
        feedbackId: "feedback_1",
        deletedAt: null,
        authorKind: "member",
        authorUserId: "user_1",
      },
      data: { body: "", deletedAt: expect.any(Date) as Date },
    });
  });

  it("reports someone else's comment, or a deleted one, as not found", async () => {
    await expect(
      deleteOwnFeedbackComment(input, fakeDb({ id: "member_1" }, 0)),
    ).rejects.toThrow(new NotFoundError("Comment not found."));
  });
});
