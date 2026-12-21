"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { FeedbackLinkCard } from "@/app/_domains/feedback/_components/feedback-link-card";
import type { GetReviewerOutput } from "../_services/get-reviewer";

type ReviewerFeedbackListProps = {
  feedback: GetReviewerOutput["feedback"];
};

export function ReviewerFeedbackList({ feedback }: ReviewerFeedbackListProps) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">
        Comments{" "}
        <span className="text-muted-foreground tabular-nums">
          {feedback.length}
        </span>
      </h2>
      {feedback.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          No comments yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {feedback.map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard feedback={item}>
                <RelativeTime date={item.createdAt} />
              </FeedbackLinkCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
