import { getLatestDate } from "./get-latest-date";

type Conversation = {
  id: string;
  reviewerId: string;
  status: string;
  lastActivityAt: Date;
};

type ReviewerActivity = {
  conversationCount: number;
  lastActivityAt: Date | null;
  /** The latest activity in a conversation that nobody ended. */
  openConversationAt: Date | null;
  apiEquivalentUsd: number;
};

/** What each Reviewer did with the assistant, by the id of the Reviewer. */
export function summarizeReviewerActivity(
  conversations: readonly Conversation[],
  usdByConversation: ReadonlyMap<string, number>,
): Map<string, ReviewerActivity> {
  const activity = new Map<string, ReviewerActivity>();
  for (const { id, reviewerId, status, lastActivityAt } of conversations) {
    const sofar = activity.get(reviewerId);
    activity.set(reviewerId, {
      conversationCount: (sofar?.conversationCount ?? 0) + 1,
      lastActivityAt: getLatestDate(
        sofar?.lastActivityAt ?? null,
        lastActivityAt,
      ),
      openConversationAt: getLatestDate(
        sofar?.openConversationAt ?? null,
        status === "active" ? lastActivityAt : null,
      ),
      apiEquivalentUsd:
        (sofar?.apiEquivalentUsd ?? 0) + (usdByConversation.get(id) ?? 0),
    });
  }
  return activity;
}
