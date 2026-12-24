import {
  feedbackRecordingAttachedEvent,
  feedbackScreenshotAttachedEvent,
  feedbackTranscriptSettledEvent,
} from "@/server/inngest/events";

/**
 * How long an automatic Issue or announcement is held back for a Recording the
 * Widget declared. Past it, the Issue goes out without the Recording.
 */
export const RECORDING_WAIT_TIMEOUT_MS = 30_000;

/**
 * How long an automatic Issue or announcement is held back for a Screenshot
 * the Widget declared: the Widget gives a full capture 15 seconds, then takes a
 * lighter one, before the upload starts. Past it, the Issue goes out without
 * the Screenshot.
 */
export const SCREENSHOT_WAIT_TIMEOUT_MS = 45_000;

/**
 * How long an automatic Issue or announcement with no note is held back for
 * its narrated Recording's transcript, so the first sentence can title it.
 * Past it, the Issue goes out titled by the label and is never retitled.
 */
export const TRANSCRIPT_WAIT_TIMEOUT_MS = 120_000;

type WaitStep = {
  waitForEvent: (
    id: string,
    opts: {
      event:
        | typeof feedbackRecordingAttachedEvent
        | typeof feedbackScreenshotAttachedEvent
        | typeof feedbackTranscriptSettledEvent;
      timeout: number;
      if: string;
    },
  ) => Promise<unknown>;
};

/** What the wait reads of a Feedback to decide whether to hold it back. */
type AwaitableFeedback = {
  comment: string;
  recording: unknown;
  screenshot: unknown;
  recordingForm: string | null;
  transcript: { state: string } | null;
};

type FindAwaitedFeedbackInput<TFeedback> = {
  /** The event that started the run. */
  event: {
    name: string;
    data: {
      feedbackId: string;
      recordingFollows?: true;
      screenshotFollows?: true;
    };
  };
  step: WaitStep;
  /** The Feedback as the run first read it. */
  feedback: TFeedback;
  readFeedback: () => Promise<TFeedback | null>;
};

/**
 * The Feedback an automatic Issue or announcement is written from, the one
 * place that says what an automatic creation waits for:
 * - a Recording the Widget declared and that is not stored yet, up to
 *   `RECORDING_WAIT_TIMEOUT_MS`;
 * - then a Screenshot the Widget declared and that is not stored yet, up to
 *   `SCREENSHOT_WAIT_TIMEOUT_MS`;
 * - otherwise the transcript of a narrated Recording with no note, while it is
 *   pending, up to `TRANSCRIPT_WAIT_TIMEOUT_MS`, so the first sentence titles
 *   it.
 * Reads the Feedback again after each wait whether the event came or not: the
 * read also catches an upload attached between the previous read and the start
 * of the wait. `null` when the Feedback is gone by then. The transcript never
 * combines with the other two: a narrated Recording is stored with its
 * Feedback.
 */
export async function findAwaitedFeedback<TFeedback extends AwaitableFeedback>({
  event,
  step,
  feedback,
  readFeedback,
}: FindAwaitedFeedbackInput<TFeedback>): Promise<TFeedback | null> {
  // An Issue created by hand is answered at once with what exists then.
  if (event.name === "feedback/integration-issue-requested") return feedback;

  const ifThisFeedback = `async.data.feedbackId == ${JSON.stringify(event.data.feedbackId)}`;
  const awaitsScreenshot = (current: TFeedback) =>
    event.data.screenshotFollows === true && !current.screenshot;

  if (event.data.recordingFollows && !feedback.recording) {
    await step.waitForEvent("wait-for-recording", {
      event: feedbackRecordingAttachedEvent,
      timeout: RECORDING_WAIT_TIMEOUT_MS,
      if: ifThisFeedback,
    });
    const current = await readFeedback();
    if (!current || !awaitsScreenshot(current)) return current;
    return waitForScreenshot();
  }

  if (awaitsScreenshot(feedback)) return waitForScreenshot();

  if (awaitsTitle(feedback)) {
    await step.waitForEvent("wait-for-transcript", {
      event: feedbackTranscriptSettledEvent,
      timeout: TRANSCRIPT_WAIT_TIMEOUT_MS,
      if: ifThisFeedback,
    });
    return readFeedback();
  }

  return feedback;

  async function waitForScreenshot() {
    await step.waitForEvent("wait-for-screenshot", {
      event: feedbackScreenshotAttachedEvent,
      timeout: SCREENSHOT_WAIT_TIMEOUT_MS,
      if: ifThisFeedback,
    });
    return readFeedback();
  }
}

// No transcript means one is not coming: an instance that does not transcribe,
// or a Recording removed meanwhile.
function awaitsTitle(feedback: AwaitableFeedback): boolean {
  return (
    feedback.recordingForm === "narrated" &&
    feedback.comment.trim() === "" &&
    feedback.transcript?.state === "pending"
  );
}
