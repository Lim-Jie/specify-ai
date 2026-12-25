import { FINAL_FEEDBACK_STATUSES, STATUS_COLORS } from "@workspace/widget-core";
import type { FeedbackStatus, Labels } from "@workspace/widget-core";

// Every function here takes a string: the status comes from an API response, so
// a newer server can send one this build does not know.

const STATUS_LABELS = {
  new: "statusNew",
  approved: "statusApproved",
  partially_approved: "statusPartiallyApproved",
  rejected: "statusRejected",
  in_progress: "statusInProgress",
  resolved: "statusResolved",
  closed: "statusArchived",
} as const satisfies Record<FeedbackStatus, keyof Labels>;

type StatusLabels = Pick<Labels, (typeof STATUS_LABELS)[FeedbackStatus]>;

export function statusColor(status: string) {
  const colors: Partial<Record<string, string>> = STATUS_COLORS;
  return colors[status] ?? STATUS_COLORS.new;
}

/** What the Reviewer reads beside the dot. Empty for an unknown status. */
export function statusLabel(status: string, labels: StatusLabels) {
  const keys: Partial<Record<string, keyof StatusLabels>> = STATUS_LABELS;
  const key = keys[status];
  return key ? labels[key] : "";
}

/** Whether nothing is left to do: the item gets no pin and is listed on request. */
export function isFinal(status: string) {
  return FINAL_FEEDBACK_STATUSES.some((final) => final === status);
}
