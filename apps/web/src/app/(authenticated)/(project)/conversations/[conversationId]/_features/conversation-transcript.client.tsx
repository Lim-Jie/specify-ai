"use client";

import { cn } from "@workspace/ui/lib/utils";

import { toTranscriptEntries } from "../_helpers/to-transcript-entries";
import type { GetVoiceConversationOutput } from "../_services/get-voice-conversation";

type Message = GetVoiceConversationOutput["messages"][number];

type ConversationTranscriptProps = {
  messages: Message[];
  reviewerName: string;
};

export function ConversationTranscript({
  messages,
  reviewerName,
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
                reviewerName={reviewerName}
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
  reviewerName: string;
};

function TranscriptMessage({ message, reviewerName }: TranscriptMessageProps) {
  const time = message.at.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (message.role === "tool") {
    return (
      <li className="flex items-baseline gap-3 text-xs text-muted-foreground">
        <span className="min-w-0 flex-1 break-words">{message.text}</span>
        <time className="shrink-0 tabular-nums">{time}</time>
      </li>
    );
  }

  const isReviewer = message.role === "user";
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-baseline gap-3">
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-xs font-medium",
            !isReviewer && "text-muted-foreground",
          )}
        >
          {isReviewer ? reviewerName : "Assistant"}
        </span>
        <time className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {time}
        </time>
      </div>
      <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-wrap">
        {message.text}
        {message.interrupted && (
          <span className="text-muted-foreground"> (interrupted)</span>
        )}
      </p>
    </li>
  );
}
