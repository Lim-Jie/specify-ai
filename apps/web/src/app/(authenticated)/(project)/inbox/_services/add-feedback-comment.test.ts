import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { addFeedbackComment } from "./add-feedback-comment";

type FakeDb = NonNullable<Parameters<typeof addFeedbackComment>[1]>;

function fakeDb(
  feedback: { id: string; project: { organizationId: string } } | null,
  member: { id: string } | null,
) {
  return {
    feedback: { findUnique: vi.fn().mockResolvedValue(feedback) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    feedbackComment: {
      create: vi.fn().mockResolvedValue({ id: "comment_1" }),
    },
  } as unknown as FakeDb;
}

const feedback = { id: "feedback_1", project: { organizationId: "org_1" } };
const input = { feedbackId: "feedback_1", body: "On it.", userId: "user_1" };

describe("addFeedbackComment", () => {
  it("reports an unknown feedback as not found", async () => {
    await expect(addFeedbackComment(input, fakeDb(null, null))).rejects.toThrow(
      new NotFoundError("Feedback not found."),
    );
  });

  it("refuses a caller who is not a member of the organization", async () => {
    const db = fakeDb(feedback, null);

    await expect(addFeedbackComment(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.feedbackComment.create).not.toHaveBeenCalled();
  });

  it("writes the comment as the member's", async () => {
    const db = fakeDb(feedback, { id: "member_1" });

    await expect(addFeedbackComment(input, db)).resolves.toEqual({
      id: "comment_1",
    });
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: { organizationId: "org_1", userId: "user_1" },
      select: { id: true },
    });
    expect(db.feedbackComment.create).toHaveBeenCalledWith({
      data: {
        feedbackId: "feedback_1",
        body: "On it.",
        authorKind: "member",
        authorUserId: "user_1",
        authorReviewerId: null,
      },
      select: { id: true },
    });
  });
});
