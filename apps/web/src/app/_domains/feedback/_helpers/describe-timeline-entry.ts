import type { FeedbackStatus } from "../_types/feedback-status";
import { getFeedbackStatusLabel } from "./feedback-status-label";

/** Who an entry names, as the timeline service hands it out. */
export type TimelineEntryActor =
  | { kind: "member"; name: string | null }
  | { kind: "reviewer"; name: string | null }
  | { kind: "agent" }
  | { kind: "tracker"; tracker: string };

/** The name a timeline shows for its actor, never an email. */
export function getTimelineActorName(actor: TimelineEntryActor) {
  switch (actor.kind) {
    case "member":
      return actor.name ?? "Former member";
    case "reviewer":
      return actor.name ?? "Former reviewer";
    case "agent":
      return "The agent";
    case "tracker":
      return actor.tracker;
  }
}

/** Which side wrote a comment: the team or the client. */
export function getTimelineActorSide(actor: TimelineEntryActor) {
  return actor.kind === "reviewer" ? "Client" : "Team";
}

/** What a Status change entry says after its actor's name. */
export function describeStatusChange(
  previousStatus: FeedbackStatus,
  newStatus: FeedbackStatus,
) {
  return `changed the status from ${getFeedbackStatusLabel(previousStatus)} to ${getFeedbackStatusLabel(newStatus)}.`;
}
