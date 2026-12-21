"use client";

import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { cn } from "@workspace/ui/lib/utils";
import { Sparkles } from "lucide-react";

import { toTranscriptEntries } from "../_helpers/to-transcript-entries";
import type { GetVoiceConversationOutput } from "../_services/get-voice-conversation";

type Message = GetVoiceConversationOutput["messages"][number];
type Reviewer = GetVoiceConversationOutput["reviewer"];

type ConversationTranscriptProps = {
  messages: Message[];
  reviewer: Reviewer;
};

export function ConversationTranscript({
  messages,
  reviewer,
}: ConversationTranscriptProps) {
  if (messages.length === 0) {
    return (
      <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
        Nothing was said in this conversation.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-4">
      {toTranscriptEntries(messages).map((entry) => {
        switch (entry.kind) {
          case "day":
            return (
              <TranscriptMark key={entry.key}>
                {entry.at.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </TranscriptMark>
            );
          case "page":
            return (
              <TranscriptMark key={entry.key}>
                <span className="font-mono">{entry.path}</span>
              </TranscriptMark>
            );
          case "message":
            return (
              <TranscriptMessage
                key={entry.key}
                message={entry.message}
                reviewer={reviewer}
              />
            );
        }
      })}
    </ol>
  );
}

type TranscriptMarkProps = {
  children: React.ReactNode;
};

function TranscriptMark({ children }: TranscriptMarkProps) {
  return (
    <li className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="min-w-0 truncate">{children}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </li>
  );
}

type TranscriptMessageProps = {
  message: Message;
  reviewer: Reviewer;
};

function TranscriptMessage({ message, reviewer }: TranscriptMessageProps) {
  const time = message.at.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (message.role === "tool") {
    return (
      <li className="flex items-baseline gap-3 pl-11 text-xs text-muted-foreground">
        <span className="min-w-0 flex-1 break-words">
          <TextWithColors text={message.text} />
        </span>
        <time className="shrink-0 tabular-nums">{time}</time>
      </li>
    );
  }

  const isReviewer = message.role === "user";
  return (
    <li className="flex gap-3">
      {isReviewer ? (
        <ReviewerAvatar reviewer={reviewer} size={32} />
      ) : (
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full border text-muted-foreground"
          aria-hidden
        >
          <Sparkles className="size-4" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-3">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-xs font-medium",
              !isReviewer && "text-muted-foreground",
            )}
          >
            {isReviewer ? reviewer.name : "Assistant"}
          </span>
          <time className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {time}
          </time>
        </div>
        <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-wrap">
          <TextWithColors text={message.text} />
          {message.interrupted && (
            <span className="text-muted-foreground"> (interrupted)</span>
          )}
        </p>
      </div>
    </li>
  );
}
