import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { updateFeedbackRequestType } from "./update-feedback-request-type";

type FakeDb = NonNullable<Parameters<typeof updateFeedbackRequestType>[1]>;

function fakeDb(
  feedback: { project: { organizationId: string } } | null,
  member: { id: string } | null,
) {
  return {
    feedback: {
      findUnique: vi.fn().mockResolvedValue(feedback),
      update: vi.fn().mockResolvedValue({ id: "feedback_1" }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
  } as unknown as FakeDb;
}

const feedback = { project: { organizationId: "org_1" } };
const input = {
  feedbackId: "feedback_1",
  requestType: "backend" as const,
  userId: "user_1",
};

describe("updateFeedbackRequestType", () => {
  it("reports an unknown feedback as not found", async () => {
    await expect(
      updateFeedbackRequestType(input, fakeDb(null, null)),
    ).rejects.toThrow(new NotFoundError("Feedback not found."));
  });

  it("refuses a caller who is not a member of the project's organization", async () => {
    const db = fakeDb(feedback, null);

    await expect(updateFeedbackRequestType(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.feedback.update).not.toHaveBeenCalled();
  });

  it.each(["backend" as const, null])("stores %s", async (requestType) => {
    const db = fakeDb(feedback, { id: "member_1" });

    await updateFeedbackRequestType({ ...input, requestType }, db);

    expect(db.feedback.update).toHaveBeenCalledWith({
      where: { id: "feedback_1" },
      data: { requestType },
    });
  });
});
