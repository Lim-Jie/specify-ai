import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { getFeedbackTimeline } from "./get-feedback-timeline";

type FakeDb = NonNullable<Parameters<typeof getFeedbackTimeline>[1]>;

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute));

const timelineRow = {
  id: "feedback_1",
  createdAt: at(0),
  reviewer: { name: "Ann" },
  statusChanges: [
    {
      id: "change_1",
      createdAt: at(10),
      previousStatus: "new",
      newStatus: "approved",
      actorKind: "user",
      origin: null,
      actorUser: { name: "Dana" },
    },
    {
      id: "change_2",
      createdAt: at(30),
      previousStatus: "approved",
      newStatus: "in_progress",
      actorKind: "tracker",
      origin: "jira",
      actorUser: null,
    },
  ],
  edits: [{ id: "edit_1", createdAt: at(35), editorUser: { name: "Dana" } }],
  comments: [
    {
      id: "comment_1",
      createdAt: at(5),
      authorKind: "reviewer",
      authorUserId: null,
      authorReviewerId: "reviewer_1",
      body: "<b>Please</b> hurry",
      deletedAt: null,
      authorUser: null,
      authorReviewer: { name: "Ann" },
    },
    {
      id: "comment_2",
      createdAt: at(20),
      authorKind: "member",
      authorUserId: "user_1",
      authorReviewerId: null,
      body: "",
      deletedAt: at(25),
      authorUser: { name: "Dana" },
      authorReviewer: null,
    },
    {
      id: "comment_3",
      createdAt: at(40),
      authorKind: "member",
      authorUserId: "user_1",
      authorReviewerId: null,
      body: "Shipped.",
      deletedAt: null,
      authorUser: null,
      authorReviewer: null,
    },
  ],
};

function fakeDb(member: { id: string } | null) {
  const findUnique = vi
    .fn()
    .mockResolvedValueOnce({
      id: "feedback_1",
      project: { organizationId: "org_1" },
    })
    .mockResolvedValueOnce(timelineRow);
  return {
    feedback: {
      findUnique,
      findUniqueOrThrow: vi.fn().mockResolvedValue({ status: "in_progress" }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
  } as unknown as FakeDb;
}

describe("getFeedbackTimeline", () => {
  it("refuses a caller who is not a member of the organization, before reading any history", async () => {
    const db = fakeDb(null);

    await expect(
      getFeedbackTimeline({ feedbackId: "feedback_1", userId: "user_1" }, db),
    ).rejects.toThrow(new ForbiddenError("Access denied."));

    expect(db.feedback.findUnique).toHaveBeenCalledTimes(1);
    expect(db.feedback.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it("lists the Statuses with their times alone: no id and no name", async () => {
    const { statusHistory } = await getFeedbackTimeline(
      { feedbackId: "feedback_1", userId: "user_1" },
      fakeDb({ id: "member_1" }),
    );

    expect(statusHistory).toEqual([
      { status: "new", enteredAt: at(0) },
      { status: "approved", enteredAt: at(10) },
      { status: "in_progress", enteredAt: at(30) },
    ]);
  });

  it("orders creation, Status changes, edits and comments, keeping a deleted comment's place", async () => {
    const { entries } = await getFeedbackTimeline(
      { feedbackId: "feedback_1", userId: "user_1" },
      fakeDb({ id: "member_1" }),
    );

    expect(entries.map((entry) => entry.id)).toEqual([
      "created-feedback_1",
      "comment_1",
      "change_1",
      "comment_2",
      "change_2",
      "edit_1",
      "comment_3",
    ]);
    expect(entries[0]).toEqual({
      kind: "created",
      id: "created-feedback_1",
      createdAt: at(0),
      actor: { kind: "reviewer", name: "Ann" },
    });
    expect(entries[2]).toMatchObject({
      kind: "status",
      previousStatus: "new",
      newStatus: "approved",
      actor: { kind: "member", name: "Dana" },
    });
    expect(entries[4]).toMatchObject({
      actor: { kind: "tracker", tracker: "Jira" },
    });
    // The text as written: escaping is the renderer's job.
    expect(entries[1]).toMatchObject({
      body: "<b>Please</b> hurry",
      canDelete: false,
    });
    expect(entries[3]).toMatchObject({
      body: null,
      isDeleted: true,
      canDelete: false,
    });
    expect(entries[5]).toEqual({
      kind: "edited",
      id: "edit_1",
      createdAt: at(35),
      actor: { kind: "member", name: "Dana" },
    });
    expect(entries[6]).toMatchObject({
      actor: { kind: "member", name: null },
      canDelete: true,
    });
  });

  it("names nobody by email or account id", async () => {
    const { entries } = await getFeedbackTimeline(
      { feedbackId: "feedback_1", userId: "user_1" },
      fakeDb({ id: "member_1" }),
    );

    const json = JSON.stringify(entries);
    expect(json).not.toContain("user_1");
    expect(json).not.toContain("reviewer_1");
  });
});
