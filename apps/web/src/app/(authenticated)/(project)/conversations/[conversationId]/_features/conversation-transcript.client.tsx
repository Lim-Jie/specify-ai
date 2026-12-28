"use client";

import { TranscriptBubble } from "../_components/transcript-bubble";
import { TranscriptMark } from "../_components/transcript-mark";
import { TranscriptToolLog } from "../_components/transcript-tool-log";
import { toTranscriptEntries } from "../_helpers/to-transcript-entries";
import type { GetVoiceConversationOutput } from "../_services/get-voice-conversation";

type ConversationTranscriptProps = {
  messages: GetVoiceConversationOutput["messages"];
  reviewer: GetVoiceConversationOutput["reviewer"];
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
    <ol className="flex min-w-0 flex-col gap-4">
      {toTranscriptEntries(messages).map((entry) => {
        switch (entry.kind) {
          case "day":
          case "page":
            return <TranscriptMark key={entry.key} mark={entry} />;
          case "toolLog":
            return <TranscriptToolLog key={entry.key} log={entry} />;
          case "message":
            return (
              <TranscriptBubble
                key={entry.key}
                message={entry.message}
                reviewerName={reviewer.name}
              />
            );
        }
      })}
    </ol>
  );
}
