import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import type { z } from "zod";

/** What selected comments can be set to. New is where one starts. */
export const BulkStatusEnum = VisibleFeedbackStatusEnum.exclude(["new"]);

export type BulkStatus = z.infer<typeof BulkStatusEnum>;

export type BulkStatusChange = {
  status: BulkStatus;
  /** The comments that really change. */
  feedbackIds: string[];
  /** How many selected comments have the Status already. */
  unchangedCount: number;
};

export function planBulkStatusChange(
  selected: { id: string; status: string }[],
  status: BulkStatus,
): BulkStatusChange {
  const feedbackIds = selected
    .filter((item) => item.status !== status)
    .map((item) => item.id);
  return {
    status,
    feedbackIds,
    unchangedCount: selected.length - feedbackIds.length,
  };
}

/** Accounts for the selected comments the count leaves out. */
export function getUnchangedNote({
  status,
  unchangedCount,
}: BulkStatusChange): string | null {
  if (unchangedCount === 0) return null;
  const label = getFeedbackStatusLabel(status);
  return unchangedCount === 1
    ? `1 selected comment is already ${label} and stays as it is.`
    : `${unchangedCount} selected comments are already ${label} and stay as they are.`;
}

/** For a change that would change nothing. */
export function getNothingToChangeMessage({
  status,
  unchangedCount,
}: BulkStatusChange): string {
  const label = getFeedbackStatusLabel(status);
  return unchangedCount === 1
    ? `The selected comment is already ${label}.`
    : `All ${unchangedCount} selected comments are already ${label}.`;
}

export type BulkStatusNotice = {
  tone: "success" | "warning" | "error";
  message: string;
};

/** What to say once the server has answered with how many it changed. */
export function getBulkStatusNotice({
  status,
  changed,
  requested,
}: {
  status: BulkStatus;
  changed: number;
  requested: number;
}): BulkStatusNotice {
  const label = getFeedbackStatusLabel(status);
  if (changed === 0) {
    return {
      tone: "error",
      message: `No comments changed to ${label}. They may have been deleted.`,
    };
  }
  if (changed < requested) {
    return {
      tone: "warning",
      message: `${changed} of ${requested} comments changed to ${label}. The rest may have been deleted.`,
    };
  }
  return {
    tone: "success",
    message: `${formatCommentCount(changed)} changed to ${label}.`,
  };
}

export function formatCommentCount(count: number): string {
  return `${count} ${count === 1 ? "comment" : "comments"}`;
}
