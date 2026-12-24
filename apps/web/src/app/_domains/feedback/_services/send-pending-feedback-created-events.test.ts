import { beforeEach, describe, expect, it, vi } from "vitest";

const inngestSend = vi.fn();

vi.mock("@/server/inngest", () => ({ inngest: { send: inngestSend } }));

const { sendPendingFeedbackCreatedEvents } =
  await import("./send-pending-feedback-created-events");

type FakeDb = NonNullable<
  Parameters<typeof sendPendingFeedbackCreatedEvents>[1]
>;

const NOW = new Date("2026-06-01T12:00:00.000Z");

function fakeDb(pending: { id: string; recordingForm: string | null }[]) {
  const findMany = vi.fn().mockResolvedValue(pending);
  const updateMany = vi.fn().mockResolvedValue({ count: pending.length });
  return {
    db: { feedback: { findMany, updateMany } } as unknown as FakeDb,
    findMany,
    updateMany,
  };
}

describe("sendPendingFeedbackCreatedEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inngestSend.mockResolvedValue({ ids: [] });
  });

  it("reads only marks older than the first send's own retries, oldest first", async () => {
    const { db, findMany } = fakeDb([]);

    await sendPendingFeedbackCreatedEvents(NOW, db);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          createdEventPendingSince: {
            lte: new Date("2026-06-01T11:58:00.000Z"),
          },
        },
        orderBy: { createdEventPendingSince: "asc" },
      }),
    );
  });

  it("sends nothing when every Feedback was announced", async () => {
    const { db, updateMany } = fakeDb([]);

    await expect(sendPendingFeedbackCreatedEvents(NOW, db)).resolves.toEqual({
      sent: 0,
    });
    expect(inngestSend).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("sends each pending Feedback's event under its own id and clears the marks", async () => {
    const { db, updateMany } = fakeDb([
      { id: "feedback_1", recordingForm: null },
      { id: "feedback_2", recordingForm: "narrated" },
      { id: "feedback_3", recordingForm: "automatic" },
    ]);

    await expect(sendPendingFeedbackCreatedEvents(NOW, db)).resolves.toEqual({
      sent: 3,
    });

    expect(inngestSend).toHaveBeenCalledWith([
      {
        name: "feedback/created",
        data: { feedbackId: "feedback_1" },
        id: "feedback-created-feedback_1",
      },
      {
        name: "feedback/created",
        data: { feedbackId: "feedback_2", narratedRecording: true },
        id: "feedback-created-feedback_2",
      },
      {
        name: "feedback/created",
        data: { feedbackId: "feedback_3" },
        id: "feedback-created-feedback_3",
      },
    ]);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["feedback_1", "feedback_2", "feedback_3"] } },
      data: { createdEventPendingSince: null },
    });
  });

  it("keeps the marks for the next run when the queue is still down", async () => {
    inngestSend.mockRejectedValue(new Error("event API down"));
    const { db, updateMany } = fakeDb([
      { id: "feedback_1", recordingForm: null },
    ]);

    await expect(sendPendingFeedbackCreatedEvents(NOW, db)).rejects.toThrow(
      "event API down",
    );
    expect(updateMany).not.toHaveBeenCalled();
  });
});
