import type { FeedbackTimelineEntry } from "@/app/_domains/feedback/_services/list-feedback-timeline";

export type StatusHistoryEntry = {
  status: string;
  /** Null when the change was never recorded. */
  enteredAt: Date | null;
};

/**
 * Every Status a Feedback has been in, oldest first, from its timeline. The
 * record of changes is younger than some Feedback, so a Status it does not
 * lead to is listed without a time rather than with a guess.
 */
export function buildStatusHistory(
  entries: FeedbackTimelineEntry[],
  currentStatus: string,
) {
  const history: StatusHistoryEntry[] = [];
  const addUnrecorded = (status: string) => {
    if (history.at(-1)?.status !== status) {
      history.push({ status, enteredAt: null });
    }
  };

  for (const entry of entries) {
    if (entry.kind === "created") {
      history.push({ status: "new", enteredAt: entry.createdAt });
    }
    if (entry.kind === "status") {
      addUnrecorded(entry.previousStatus);
      history.push({ status: entry.newStatus, enteredAt: entry.createdAt });
    }
  }
  addUnrecorded(currentStatus);

  return history;
}
