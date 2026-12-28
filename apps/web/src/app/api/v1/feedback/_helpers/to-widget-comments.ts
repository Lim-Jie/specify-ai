import { getTimelineActorName } from "@/app/_domains/feedback/_helpers/describe-timeline-entry";
import type { FeedbackTimelineEntry } from "@/app/_domains/feedback/_services/list-feedback-timeline";

/**
 * The comments of a timeline as the Widget shows them: flat, with the name
 * already composed, so the Widget's bundle stays small. A name and which side
 * wrote it, never an email or an account id. An edit of the Reviewer's words is
 * a row of its own, as the Widget is the only place they would learn of it.
 */
export function toWidgetComments(entries: FeedbackTimelineEntry[]) {
  return entries.flatMap((entry) => {
    if (entry.kind !== "comment" && entry.kind !== "edited") return [];
    const isClient = entry.actor.kind === "reviewer";
    const name = getTimelineActorName(entry.actor);
    return [
      {
        id: entry.id,
        // Composed here so the Widget needs no label of its own for it.
        author: isClient ? name : `${name} · Team`,
        side: isClient ? "client" : "team",
        // Null once deleted: the Widget shows a marker in its place.
        body: entry.kind === "edited" ? "Edited this item." : entry.body,
        mine: entry.kind === "comment" && entry.canDelete,
        createdAt: entry.createdAt,
      },
    ];
  });
}
