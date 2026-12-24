import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const deleteAssets = vi.fn();

vi.mock("@/server/storage/delete-assets", () => ({ deleteAssets }));

const { deleteReviewer } = await import("./delete-reviewer");

type FakeDb = NonNullable<Parameters<typeof deleteReviewer>[1]>;

type FeedbackAssets = {
  screenshotId: string | null;
  screenshotAfterId: string | null;
  recordingId: string | null;
  audioSegments: Array<{ assetId: string }>;
  joinedAudioId: string | null;
};

function fakeDb({
  reviewer = { id: "reviewer_1", project: { organizationId: "org_1" } },
  membership = { id: "member_1" },
  feedback = [] as FeedbackAssets[],
}: {
  reviewer?: { id: string; project: { organizationId: string } } | null;
  membership?: { id: string } | null;
  feedback?: FeedbackAssets[];
} = {}) {
  return {
    reviewer: {
      findUnique: vi.fn().mockResolvedValue(reviewer),
      delete: vi.fn().mockResolvedValue(reviewer),
    },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    feedback: { findMany: vi.fn().mockResolvedValue(feedback) },
  } as unknown as FakeDb;
}

const input = { reviewerId: "reviewer_1", userId: "user_1" };

describe("deleteReviewer", () => {
  beforeEach(() => {
    deleteAssets.mockReset();
  });

  it("reports an unknown reviewer as not found", async () => {
    const db = fakeDb({ reviewer: null });

    await expect(deleteReviewer(input, db)).rejects.toThrow(
      new NotFoundError("Reviewer not found."),
    );
    expect(db.reviewer.delete).not.toHaveBeenCalled();
    expect(deleteAssets).not.toHaveBeenCalled();
  });

  it("refuses a caller who is not an owner or an admin of the reviewer's organization", async () => {
    const db = fakeDb({ membership: null });

    await expect(deleteReviewer(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.reviewer.delete).not.toHaveBeenCalled();
    expect(deleteAssets).not.toHaveBeenCalled();
  });

  it("frees the files of the reviewer's feedback once the reviewer is deleted", async () => {
    const db = fakeDb({
      feedback: [
        {
          screenshotId: "shot_1",
          screenshotAfterId: "after_1",
          recordingId: "recording_1",
          audioSegments: [{ assetId: "segment_1" }, { assetId: "segment_2" }],
          joinedAudioId: "joined_1",
        },
        {
          screenshotId: "shot_2",
          screenshotAfterId: null,
          recordingId: null,
          audioSegments: [],
          joinedAudioId: null,
        },
      ],
    });
    deleteAssets.mockImplementation(() => {
      expect(db.reviewer.delete).toHaveBeenCalledWith({
        where: { id: "reviewer_1" },
      });
    });

    await expect(deleteReviewer(input, db)).resolves.toEqual({
      id: "reviewer_1",
    });
    expect(db.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ reviewerId: "reviewer_1" }),
      }),
    );
    expect(deleteAssets).toHaveBeenCalledWith([
      "shot_1",
      "after_1",
      "recording_1",
      "segment_1",
      "segment_2",
      "joined_1",
      "shot_2",
    ]);
  });
});
