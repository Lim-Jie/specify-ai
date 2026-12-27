import { NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";
import { listFeedbackTimeline } from "./list-feedback-timeline";

type FakeDb = NonNullable<Parameters<typeof listFeedbackTimeline>[1]>;

const at = new Date(Date.UTC(2026, 11, 1, 9));

function comment(id: string, authorReviewerId: string | null) {
  return {
    id,
    createdAt: at,
    authorKind: authorReviewerId ? "reviewer" : "member",
    authorUserId: authorReviewerId ? null : "user_1",
    authorReviewerId,
    body: "Text",
    deletedAt: null,
    authorUser: authorReviewerId ? null : { name: "Dana" },
    authorReviewer: authorReviewerId ? { name: "Ann" } : null,
  };
}

function fakeDb(row: unknown) {
  return {
    feedback: { findUnique: vi.fn().mockResolvedValue(row) },
  } as unknown as FakeDb;
}

const row = {
  id: "feedback_1",
  createdAt: at,
  reviewer: { name: "Ann" },
  statusChanges: [
    {
      id: "change_1",
      createdAt: at,
      previousStatus: "new",
      newStatus: "no_longer_a_status",
      actorKind: "agent",
      origin: null,
      actorUser: null,
    },
  ],
  edits: [
    { id: "edit_1", createdAt: at, editorUser: { name: "Dana" } },
    { id: "edit_2", createdAt: at, editorUser: null },
  ],
  comments: [
    comment("own", "reviewer_1"),
    comment("other", "reviewer_2"),
    comment("team", null),
  ],
};

describe("listFeedbackTimeline", () => {
  it("lets a Reviewer delete only their own comment", async () => {
    const { entries } = await listFeedbackTimeline(
      {
        feedbackId: "feedback_1",
        viewer: { kind: "reviewer", reviewerId: "reviewer_1" },
      },
      fakeDb(row),
    );

    const deletable = entries.flatMap((entry) =>
      entry.kind === "comment" && entry.canDelete ? [entry.id] : [],
    );
    expect(deletable).toEqual(["own"]);
  });

  it("lets a visitor with no Reviewer delete nothing", async () => {
    const { entries } = await listFeedbackTimeline(
      {
        feedbackId: "feedback_1",
        viewer: { kind: "reviewer", reviewerId: null },
      },
      fakeDb(row),
    );

    expect(
      entries.some((entry) => entry.kind === "comment" && entry.canDelete),
    ).toBe(false);
  });

  it("leaves out a Status change it cannot read", async () => {
    const { entries } = await listFeedbackTimeline(
      {
        feedbackId: "feedback_1",
        viewer: { kind: "member", userId: "user_1" },
      },
      fakeDb(row),
    );

    expect(entries.some((entry) => entry.kind === "status")).toBe(false);
  });

  it("tells a Reviewer who edited the text and when, and nothing more", async () => {
    const { entries } = await listFeedbackTimeline(
      {
        feedbackId: "feedback_1",
        viewer: { kind: "reviewer", reviewerId: "reviewer_1" },
      },
      fakeDb(row),
    );

    expect(entries.filter((entry) => entry.kind === "edited")).toEqual([
      {
        kind: "edited",
        id: "edit_1",
        createdAt: at,
        actor: { kind: "member", name: "Dana" },
      },
      {
        kind: "edited",
        id: "edit_2",
        createdAt: at,
        actor: { kind: "member", name: null },
      },
    ]);
  });

  it("reports an unknown Feedback as not found", async () => {
    await expect(
      listFeedbackTimeline(
        { feedbackId: "x", viewer: { kind: "member", userId: "user_1" } },
        fakeDb(null),
      ),
    ).rejects.toThrow(new NotFoundError("Feedback not found."));
  });
});
