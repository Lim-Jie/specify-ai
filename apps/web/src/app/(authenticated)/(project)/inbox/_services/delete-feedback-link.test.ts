import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { deleteFeedbackLink } from "./delete-feedback-link";

type FakeDb = NonNullable<Parameters<typeof deleteFeedbackLink>[1]>;

function fakeDb(member: { id: string } | null) {
  return {
    feedback: {
      findUnique: vi.fn().mockResolvedValue({
        id: "feedback_1",
        project: { organizationId: "org_1" },
      }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    feedbackLink: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
  } as unknown as FakeDb;
}

const input = {
  feedbackId: "feedback_1",
  linkId: "link_1",
  userId: "user_1",
};

describe("deleteFeedbackLink", () => {
  it("refuses a caller who is not a member of the feedback's organization", async () => {
    const db = fakeDb(null);

    await expect(deleteFeedbackLink(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.feedbackLink.deleteMany).not.toHaveBeenCalled();
  });

  it("detaches the link from that feedback only, and is no error when it is gone", async () => {
    const db = fakeDb({ id: "member_1" });

    await expect(deleteFeedbackLink(input, db)).resolves.toEqual({
      id: "link_1",
    });
    expect(db.feedbackLink.deleteMany).toHaveBeenCalledWith({
      where: { id: "link_1", feedbackId: "feedback_1" },
    });
  });
});
