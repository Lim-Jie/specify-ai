import { z } from "zod";

// Canonical feedback statuses. The literal "closed" is rendered as "Archived"
// in the UI; see CONTEXT.md for the glossary. The DB column is a free-form
// String, so this Zod enum is the only runtime validator. Its order is the one
// the dashboard shows them in.
export const FeedbackStatusEnum = z.enum([
  "new",
  "approved",
  "partially_approved",
  "rejected",
  "in_progress",
  "resolved",
  "closed",
]);

// The team's answer to what a Reviewer asked for.
export const DecisionStatusEnum = FeedbackStatusEnum.extract([
  "approved",
  "partially_approved",
  "rejected",
]);

// The Statuses a list, a filter or the task board shows: Archived hides an item.
export const VisibleFeedbackStatusEnum = FeedbackStatusEnum.exclude(["closed"]);

// Open work: what a count of open Feedback covers, and the comments the
// assistant is told about. Rejected is an answer, so nothing is left to do.
export const OPEN_FEEDBACK_STATUSES = [
  "new",
  "approved",
  "partially_approved",
  "in_progress",
] satisfies Array<z.infer<typeof FeedbackStatusEnum>>;
