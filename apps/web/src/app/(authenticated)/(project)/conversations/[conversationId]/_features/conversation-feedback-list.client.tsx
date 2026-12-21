"use client";

import { FeedbackLinkCard } from "@/app/_domains/feedback/_components/feedback-link-card";

import type { GetVoiceConversationOutput } from "../_services/get-voice-conversation";

type ConversationFeedbackListProps = {
  feedback: GetVoiceConversationOutput["feedback"];
};

export function ConversationFeedbackList({
  feedback,
}: ConversationFeedbackListProps) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">
        Comments{" "}
        <span className="text-muted-foreground tabular-nums">
          {feedback.length}
        </span>
      </h2>
      {feedback.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This conversation made no comments.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {feedback.map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard feedback={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
