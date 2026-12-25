import { getTimelineActorName } from "@/app/_domains/feedback/_helpers/describe-timeline-entry";
import type { FeedbackTimelineEntry } from "@/app/_domains/feedback/_services/list-feedback-timeline";

/**
 * The comments of a timeline as the Widget shows them: flat, with the name
 * already composed, so the Widget's bundle stays small. A name and which side
 * wrote it, never an email or an account id.
 */
export function toWidgetComments(entries: FeedbackTimelineEntry[]) {
  return entries.flatMap((entry) =>
    entry.kind === "comment"
      ? [
          {
            id: entry.id,
            // Composed here so the Widget needs no label of its own for it.
            author:
              entry.actor.kind === "reviewer"
                ? getTimelineActorName(entry.actor)
                : `${getTimelineActorName(entry.actor)} · Team`,
            side: entry.actor.kind === "reviewer" ? "client" : "team",
            // Null once deleted: the Widget shows a marker in its place.
            body: entry.body,
            mine: entry.canDelete,
            createdAt: entry.createdAt,
          },
        ]
      : [],
  );
}
