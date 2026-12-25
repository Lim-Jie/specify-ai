"use client";

import { Button } from "@workspace/ui/components/button";
import { Textarea } from "@workspace/ui/components/textarea";
import { useState } from "react";
import { FEEDBACK_COMMENT_MAX_LENGTH } from "../_helpers/feedback-comment-limits";

type FeedbackCommentComposerProps = {
  /** Sends the comment; a rejection keeps the text and shows the reason. */
  onSubmit: (body: string) => Promise<void>;
  /** Who reads what is written here, said under the box. */
  notice: string;
};

/** The box under a timeline where the team or the client adds a comment. */
export function FeedbackCommentComposer({
  onSubmit,
  notice,
}: FeedbackCommentComposerProps) {
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = body.trim();

  async function send() {
    if (!trimmed || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setBody("");
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The comment could not be sent.",
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void send();
          }
        }}
        maxLength={FEEDBACK_COMMENT_MAX_LENGTH}
        placeholder="Add a comment"
        aria-label="Add a comment"
        className="min-h-20 text-sm"
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{notice}</p>
        <Button
          type="submit"
          size="sm"
          disabled={!trimmed || isSending}
          className="shrink-0"
        >
          Comment
        </Button>
      </div>
    </form>
  );
}
