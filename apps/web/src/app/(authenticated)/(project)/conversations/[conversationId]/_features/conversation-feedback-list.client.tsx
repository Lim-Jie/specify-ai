"use client";

import {
  FeedbackLinkCard,
  FeedbackLinkList,
} from "@/app/_domains/feedback/_components/feedback-link-card";

import type { GetVoiceConversationOutput } from "../_services/get-voice-conversation";

type ConversationFeedbackListProps = {
  feedback: GetVoiceConversationOutput["feedback"];
};

export function ConversationFeedbackList({
  feedback,
}: ConversationFeedbackListProps) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">
        Comments{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {feedback.length}
        </span>
      </h2>
      {feedback.length === 0 ? (
        <p className="text-base text-muted-foreground">
          This conversation made no comments.
        </p>
      ) : (
        <FeedbackLinkList>
          {feedback.map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard feedback={item} />
            </li>
          ))}
        </FeedbackLinkList>
      )}
    </section>
  );
}
