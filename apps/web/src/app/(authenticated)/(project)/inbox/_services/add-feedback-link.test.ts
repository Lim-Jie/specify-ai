import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { addFeedbackLink } from "./add-feedback-link";

type FakeDb = NonNullable<Parameters<typeof addFeedbackLink>[1]>;

function fakeDb(
  feedback: { id: string; project: { organizationId: string } } | null,
  member: { id: string } | null,
) {
  return {
    feedback: { findUnique: vi.fn().mockResolvedValue(feedback) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    feedbackLink: {
      count: vi.fn().mockResolvedValue(0),
      upsert: vi.fn().mockResolvedValue({ provider: "github", url }),
    },
  } as unknown as FakeDb;
}

const url = "https://github.com/acme/web/pull/12";
const feedback = { id: "feedback_1", project: { organizationId: "org_1" } };
const input = { feedbackId: "feedback_1", url, userId: "user_1" };

describe("addFeedbackLink", () => {
  it("reports an unknown feedback as not found", async () => {
    await expect(addFeedbackLink(input, fakeDb(null, null))).rejects.toThrow(
      new NotFoundError("Feedback not found."),
    );
  });

  it("refuses a caller who is not a member of the feedback's organization", async () => {
    const db = fakeDb(feedback, null);

    await expect(addFeedbackLink(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: { organizationId: "org_1", userId: "user_1" },
      select: { id: true },
    });
    expect(db.feedbackLink.upsert).not.toHaveBeenCalled();
  });

  it("attaches the item for a member", async () => {
    await expect(
      addFeedbackLink(input, fakeDb(feedback, { id: "member_1" })),
    ).resolves.toEqual({ provider: "github", url });
  });
});
