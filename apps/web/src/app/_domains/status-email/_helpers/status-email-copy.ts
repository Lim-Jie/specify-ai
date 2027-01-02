import type { FeedbackStatus } from "@/app/_domains/feedback";
import { cutText } from "@workspace/widget-core";

type ClientStatusCopy = { label: string; sentence: string };

// The client's words: the labels the Widget shows them, and one plain
// sentence of what it means for them. Archived never reaches an email.
const CLIENT_STATUS_COPY: Record<FeedbackStatus, ClientStatusCopy> = {
  new: { label: "New", sentence: "It is waiting for the team to review it." },
  approved: {
    label: "Approved",
    sentence: "The team agreed and will work on it.",
  },
  partially_approved: {
    label: "Partially approved",
    sentence: "The team agreed with part of it and will work on that part.",
  },
  rejected: {
    label: "Rejected",
    sentence: "The team decided not to make this change.",
  },
  in_progress: {
    label: "In progress",
    sentence: "The team is working on it.",
  },
  resolved: { label: "Resolved", sentence: "The team finished the work." },
  closed: { label: "Archived", sentence: "The team archived it." },
};

export function getClientStatusCopy(status: FeedbackStatus) {
  return CLIENT_STATUS_COPY[status];
}

const MAX_SUBJECT_LENGTH = 120;

/** One line of text: no control character, line break or run of spaces, capped. */
export function toSingleLine(value: string, maxLength: number) {
  // eslint-disable-next-line no-control-regex -- a header must not carry a control character
  const line = value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ");
  const collapsed = line.replace(/\s+/g, " ").trim();
  return collapsed.length > maxLength
    ? `${cutText(collapsed, maxLength - 1).trimEnd()}…`
    : collapsed;
}

/** The subject of a status email: the Project's name is team-written text. */
export function buildStatusEmailSubject(projectName: string) {
  const name = toSingleLine(projectName, 60);
  return toSingleLine(
    name ? `Update on your feedback for ${name}` : "Update on your feedback",
    MAX_SUBJECT_LENGTH,
  );
}

/** How much of a Feedback's title an email shows. */
export const MAX_ITEM_TITLE_LENGTH = 140;
