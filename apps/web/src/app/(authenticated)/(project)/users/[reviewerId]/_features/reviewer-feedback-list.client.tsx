"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import {
  FeedbackLinkCard,
  FeedbackLinkList,
} from "@/app/_domains/feedback/_components/feedback-link-card";
import type { GetReviewerOutput } from "../_services/get-reviewer";

type ReviewerFeedbackListProps = {
  feedback: GetReviewerOutput["feedback"];
};

export function ReviewerFeedbackList({ feedback }: ReviewerFeedbackListProps) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">
        Comments{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {feedback.length}
        </span>
      </h2>
      {feedback.length === 0 ? (
        <p className="text-base text-muted-foreground">No comments yet.</p>
      ) : (
        <FeedbackLinkList>
          {feedback.map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard feedback={item}>
                <RelativeTime date={item.createdAt} />
              </FeedbackLinkCard>
            </li>
          ))}
        </FeedbackLinkList>
      )}
    </section>
  );
}
