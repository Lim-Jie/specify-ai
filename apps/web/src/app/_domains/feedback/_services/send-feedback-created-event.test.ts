import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const inngestSend = vi.fn();

vi.mock("@/server/inngest", () => ({ inngest: { send: inngestSend } }));

const { sendFeedbackCreatedEvent } =
  await import("./send-feedback-created-event");

type FakeDb = NonNullable<Parameters<typeof sendFeedbackCreatedEvent>[1]>;

function fakeDb() {
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  return { db: { feedback: { updateMany } } as unknown as FakeDb, updateMany };
}

describe("sendFeedbackCreatedEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the event under the Feedback's id and clears its pending mark", async () => {
    inngestSend.mockResolvedValue({ ids: ["event_1"] });
    const { db, updateMany } = fakeDb();

    await sendFeedbackCreatedEvent(
      { feedbackId: "feedback_1", recordingFollows: true },
      db,
    );

    expect(inngestSend).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1", recordingFollows: true },
      id: "feedback-created-feedback_1",
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "feedback_1" },
      data: { createdEventPendingSince: null },
    });
  });

  it("keeps the pending mark and resolves when the queue cannot be reached", async () => {
    inngestSend.mockRejectedValue(new Error("event API down"));
    const { db, updateMany } = fakeDb();

    await expect(
      sendFeedbackCreatedEvent({ feedbackId: "feedback_1" }, db),
    ).resolves.toBeUndefined();

    expect(updateMany).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});
