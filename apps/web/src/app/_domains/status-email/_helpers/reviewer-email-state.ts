/** Where a Reviewer's status emails stand, as the team and the client see it. */
export type ReviewerEmailState =
  | "none"
  | "pending"
  | "confirmed"
  | "unsubscribed";

export function readReviewerEmailState(reviewer: {
  email: string | null;
  emailConfirmedAt: Date | null;
  emailUnsubscribedAt: Date | null;
}): ReviewerEmailState {
  if (!reviewer.email) return "none";
  if (!reviewer.emailConfirmedAt) return "pending";
  return reviewer.emailUnsubscribedAt ? "unsubscribed" : "confirmed";
}
