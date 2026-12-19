"use client";

import { RequestTypeChip } from "@/app/_domains/feedback/_components/request-type-chip";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";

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
          {feedback.map((item) => {
            const appearance = getFeedbackStatusAppearance(item.status);
            const StatusIcon = appearance.icon;
            return (
              <li key={item.id}>
                <Link
                  href={`/inbox?feedbackId=${item.id}`}
                  className="flex gap-2 rounded-lg border border-border bg-card p-3 transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm"
                >
                  <StatusIcon
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      appearance.iconClassName,
                    )}
                  />
                  <span className="flex min-w-0 flex-col items-start gap-2">
                    <span className="line-clamp-3 text-sm leading-snug">
                      {item.title}
                    </span>
                    {item.requestType && (
                      <RequestTypeChip requestType={item.requestType} />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
