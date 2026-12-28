import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { updateFeedbackText } from "./update-feedback-text";

type FakeDb = NonNullable<Parameters<typeof updateFeedbackText>[1]>;

const stored = {
  id: "feedback_1",
  comment: "Make the footer darker\n\nIt fades out.",
  pageUrl: "https://client.test/about",
  updatedAt: new Date("2026-12-01T09:00:00.000Z"),
  project: { organizationId: "org_1" },
};

function fakeDb(
  feedback: typeof stored | null,
  membership: { id: string } | null,
  { updated = 1 } = {},
) {
  const tables = {
    feedback: {
      findUnique: vi.fn().mockResolvedValue(feedback),
      updateMany: vi.fn().mockResolvedValue({ count: updated }),
    },
    feedbackEdit: { create: vi.fn().mockResolvedValue({ id: "edit_1" }) },
  };
  return {
    ...tables,
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    $transaction: vi.fn(async (run: (tx: typeof tables) => Promise<unknown>) =>
      run(tables),
    ),
  } as unknown as FakeDb;
}

const input = {
  feedbackId: "feedback_1",
  previousText: stored.comment,
  title: "Make the footer lighter",
  description: "It is hard to read.",
  userId: "user_1",
};
const member = { id: "member_1" };

function expectNothingWritten(db: FakeDb) {
  expect(db.feedback.updateMany).not.toHaveBeenCalled();
  expect(db.feedbackEdit.create).not.toHaveBeenCalled();
}

describe("updateFeedbackText", () => {
  it("reports an unknown feedback as not found", async () => {
    const db = fakeDb(null, member);

    await expect(updateFeedbackText(input, db)).rejects.toThrow(
      new NotFoundError("Feedback not found."),
    );
    expectNothingWritten(db);
  });

  it("refuses a caller who is not a member of the project's organization", async () => {
    const db = fakeDb(stored, null);

    await expect(updateFeedbackText(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: { organizationId: "org_1", userId: "user_1" },
      select: { id: true },
    });
    expectNothingWritten(db);
  });

  it("saves the text and who edited it, never what it said before", async () => {
    const db = fakeDb(stored, member);

    await expect(updateFeedbackText(input, db)).resolves.toEqual({
      id: "feedback_1",
    });
    expect(db.feedback.updateMany).toHaveBeenCalledWith({
      where: { id: "feedback_1", updatedAt: stored.updatedAt },
      data: { comment: "Make the footer lighter\nIt is hard to read." },
    });
    expect(db.feedbackEdit.create).toHaveBeenCalledWith({
      data: { feedbackId: "feedback_1", editorUserId: "user_1" },
    });
  });

  it("writes nothing when neither the title nor the description changed", async () => {
    const db = fakeDb(stored, member);

    await updateFeedbackText(
      {
        ...input,
        title: "Make the footer darker",
        description: "It fades out.",
      },
      db,
    );

    expectNothingWritten(db);
  });

  it("does not replace words that changed since the edit began", async () => {
    const db = fakeDb(stored, member);

    await expect(
      updateFeedbackText({ ...input, previousText: "Older words" }, db),
    ).rejects.toThrow(ConflictError);
    expectNothingWritten(db);
  });

  it("lets only the first of two saves at the same moment through", async () => {
    const db = fakeDb(stored, member, { updated: 0 });

    await expect(updateFeedbackText(input, db)).rejects.toThrow(ConflictError);
    expect(db.feedbackEdit.create).not.toHaveBeenCalled();
  });

  it("hides the secrets of the page in what was typed", async () => {
    const db = fakeDb(
      { ...stored, pageUrl: "https://client.test/invite?token=%5Bredacted%5D" },
      member,
    );

    await updateFeedbackText(
      {
        ...input,
        description: "See https://client.test/invite?token=abc.",
      },
      db,
    );

    expect(db.feedback.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          comment:
            "Make the footer lighter\nSee https://client.test/invite?token=%5Bredacted%5D.",
        },
      }),
    );
  });
});
