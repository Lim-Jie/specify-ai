import type { UsageCost } from "@/app/_domains/voice/_helpers/format-usage";
import { getLatestDate } from "./get-latest-date";

type Conversation = {
  id: string;
  reviewerId: string;
  status: string;
  lastActivityAt: Date;
};

type ReviewerActivity = UsageCost & {
  conversationCount: number;
  lastActivityAt: Date | null;
  /** The latest activity in a conversation that nobody ended. */
  openConversationAt: Date | null;
};

/** What each Reviewer did with the assistant, by the id of the Reviewer. */
export function summarizeReviewerActivity(
  conversations: readonly Conversation[],
  costByConversation: ReadonlyMap<string, UsageCost>,
): Map<string, ReviewerActivity> {
  const activity = new Map<string, ReviewerActivity>();
  for (const { id, reviewerId, status, lastActivityAt } of conversations) {
    const sofar = activity.get(reviewerId);
    const added = costByConversation.get(id);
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
      cost: (sofar?.cost ?? 0) + (added?.cost ?? 0),
      turns: (sofar?.turns ?? 0) + (added?.turns ?? 0),
      unpricedTurns: (sofar?.unpricedTurns ?? 0) + (added?.unpricedTurns ?? 0),
    });
  }
  return activity;
}
