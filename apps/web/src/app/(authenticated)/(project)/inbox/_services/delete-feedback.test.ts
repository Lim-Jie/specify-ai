import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { deleteAsset } from "@/server/storage/delete-asset";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteFeedback } from "./delete-feedback";

vi.mock("@/server/storage/delete-asset", () => ({
  deleteAsset: vi.fn().mockResolvedValue(undefined),
}));

type FakeDb = NonNullable<Parameters<typeof deleteFeedback>[1]>;

const deleteSnapshots = vi.fn<
  NonNullable<Parameters<typeof deleteFeedback>[2]>
>(async () => {});

type FakeFeedback = {
  id: string;
  status: string;
  screenshotId: string | null;
  screenshotAfterId: string | null;
  recordingId: string | null;
  audioSegments: Array<{ assetId: string }>;
  joinedAudioId: string | null;
  project: { organizationId: string };
};

function fakeDb(
  feedback: FakeFeedback | null,
  membership: { id: string } | null,
) {
  const feedbackTable = {
    findUnique: vi.fn().mockResolvedValue(feedback),
    delete: vi.fn().mockResolvedValue({ id: "feedback_1" }),
  };
  // Marked, so a test tells the transaction client from the outer one.
  const tx = { feedback: feedbackTable, isTransaction: true };
  return {
    feedback: feedbackTable,
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
    ),
  } as unknown as FakeDb;
}

const plain: FakeFeedback = {
  id: "feedback_1",
  status: "new",
  screenshotId: null,
  screenshotAfterId: null,
  recordingId: null,
  audioSegments: [],
  joinedAudioId: null,
  project: { organizationId: "org_1" },
};

const input = { feedbackId: "feedback_1", userId: "user_1" };

describe("deleteFeedback", () => {
  beforeEach(() => {
    vi.mocked(deleteAsset).mockClear();
    deleteSnapshots.mockClear();
  });

  it("reports an unknown feedback as not found", async () => {
    await expect(
      deleteFeedback(input, fakeDb(null, null), deleteSnapshots),
    ).rejects.toThrow(new NotFoundError("Feedback not found."));
  });

  it("refuses a caller who is not a member of the project's organization, and touches nothing", async () => {
    const db = fakeDb({ ...plain, screenshotId: "asset_1" }, null);

    await expect(deleteFeedback(input, db, deleteSnapshots)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: { organizationId: "org_1", userId: "user_1" },
      select: { id: true },
    });
    expect(deleteAsset).not.toHaveBeenCalled();
    expect(deleteSnapshots).not.toHaveBeenCalled();
    expect(db.feedback.delete).not.toHaveBeenCalled();
  });

  it("removes a feedback for a member caller, though it is not archived", async () => {
    const db = fakeDb(plain, { id: "member_1" });

    await expect(deleteFeedback(input, db, deleteSnapshots)).resolves.toEqual({
      id: "feedback_1",
    });
    expect(db.feedback.delete).toHaveBeenCalledWith({
      where: { id: "feedback_1" },
    });
  });

  it("removes the snapshots of the feedback's Webhook events in the deletion's transaction, before the row goes", async () => {
    const db = fakeDb(plain, { id: "member_1" });
    const order: string[] = [];
    deleteSnapshots.mockImplementationOnce(async () => {
      order.push("snapshots");
    });
    vi.mocked(db.feedback.delete).mockImplementationOnce((async () => {
      order.push("feedback");
      return { id: "feedback_1" };
    }) as never);

    await deleteFeedback(input, db, deleteSnapshots);

    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(deleteSnapshots).toHaveBeenCalledWith(
      { feedbackIds: ["feedback_1"] },
      { db: expect.objectContaining({ isTransaction: true }) },
    );
    expect(order).toEqual(["snapshots", "feedback"]);
  });

  it("keeps the files of a feedback whose deletion fails", async () => {
    const db = fakeDb(
      { ...plain, screenshotId: "asset_1", recordingId: "recording_1" },
      { id: "member_1" },
    );
    vi.mocked(db.feedback.delete).mockRejectedValueOnce(
      new Error("The database restarted."),
    );

    await expect(deleteFeedback(input, db, deleteSnapshots)).rejects.toThrow(
      "The database restarted.",
    );
    expect(deleteAsset).not.toHaveBeenCalled();
  });

  it("frees the screenshot and the Recording of the feedback", async () => {
    const db = fakeDb(
      { ...plain, screenshotId: "asset_1", recordingId: "recording_1" },
      { id: "member_1" },
    );

    await deleteFeedback(input, db, deleteSnapshots);

    expect(deleteAsset).toHaveBeenCalledWith("asset_1");
    expect(deleteAsset).toHaveBeenCalledWith("recording_1");
  });

  it("frees both pictures of a Suggestion", async () => {
    const db = fakeDb(
      { ...plain, screenshotId: "before_1", screenshotAfterId: "after_1" },
      { id: "member_1" },
    );

    await deleteFeedback(input, db, deleteSnapshots);

    expect(vi.mocked(deleteAsset).mock.calls).toEqual([
      ["before_1"],
      ["after_1"],
    ]);
  });

  it("frees the events and every audio segment of a narrated Recording", async () => {
    const db = fakeDb(
      {
        ...plain,
        recordingId: "events_1",
        audioSegments: [{ assetId: "audio_1" }, { assetId: "audio_2" }],
      },
      { id: "member_1" },
    );

    await deleteFeedback(input, db, deleteSnapshots);

    expect(vi.mocked(deleteAsset).mock.calls).toEqual([
      ["events_1"],
      ["audio_1"],
      ["audio_2"],
    ]);
  });

  it("frees the joined audio of a narrated Recording", async () => {
    const db = fakeDb(
      { ...plain, recordingId: "events_1", joinedAudioId: "joined_1" },
      { id: "member_1" },
    );

    await deleteFeedback(input, db, deleteSnapshots);

    expect(vi.mocked(deleteAsset).mock.calls).toEqual([
      ["events_1"],
      ["joined_1"],
    ]);
    expect(db.feedback.delete).toHaveBeenCalledWith({
      where: { id: "feedback_1" },
    });
  });
});
