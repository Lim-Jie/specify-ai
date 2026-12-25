import {
  FeedbackStatusEnum,
  type FeedbackStatus,
} from "@/app/_domains/feedback";

/** One Status change as the status email job reads it. */
export type PendingStatusChange = {
  feedbackId: string;
  previousStatus: string;
  newStatus: string;
  createdAt: Date;
  /** The email address of the account that made the change, if one did. */
  actorEmail: string | null;
};

/** What the email tells about one Feedback: the Status it is in now. */
export type PlannedStatusItem = { feedbackId: string; status: FeedbackStatus };

// Archiving and Restore (Archived back to New) are the team's housekeeping,
// not news for the client.
const ARCHIVED = "closed";
const RESTORED_TO = "new";

/**
 * The items of one status email: per Feedback, its latest Status. A change the
 * recipient made themselves, an archiving, a Restore and an item back where
 * it started are left out, and so is an item whose Status is no longer the one
 * the changes ended on (it moved again since, and that change has its own
 * email) or that is Archived now.
 */
export function planStatusEmail({
  changes,
  currentStatuses,
  recipientEmail,
}: {
  changes: PendingStatusChange[];
  currentStatuses: Map<string, string>;
  recipientEmail: string;
}): PlannedStatusItem[] {
  const recipient = recipientEmail.trim().toLowerCase();
  const byFeedback = new Map<string, PendingStatusChange[]>();

  for (const change of [...changes].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  )) {
    if (change.actorEmail?.trim().toLowerCase() === recipient) continue;
    if (
      change.newStatus === ARCHIVED ||
      (change.previousStatus === ARCHIVED && change.newStatus === RESTORED_TO)
    ) {
      continue;
    }
    byFeedback.set(change.feedbackId, [
      ...(byFeedback.get(change.feedbackId) ?? []),
      change,
    ]);
  }

  const items: PlannedStatusItem[] = [];
  for (const [feedbackId, list] of byFeedback) {
    const first = list[0];
    const last = list[list.length - 1];
    if (!first || !last) continue;
    if (first.previousStatus === last.newStatus) continue;
    if (currentStatuses.get(feedbackId) !== last.newStatus) continue;
    const status = FeedbackStatusEnum.safeParse(last.newStatus);
    if (!status.success) continue;
    items.push({ feedbackId, status: status.data });
  }
  return items;
}
