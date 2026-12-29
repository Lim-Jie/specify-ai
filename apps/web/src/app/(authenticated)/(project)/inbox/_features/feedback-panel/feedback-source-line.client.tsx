"use client";

import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { FeedbackPageLink, FeedbackVideoLink } from "./feedback-place-link";

type FeedbackSourceLineProps = {
  feedback: ListFeedbackOutput[number];
  onViewConversation: () => void;
};

/**
 * Where a Feedback comes from, on one line under its text: the page or the
 * Video, the Reviewer and the conversation. A long page gives way first.
 */
export function FeedbackSourceLine({
  feedback,
  onViewConversation,
}: FeedbackSourceLineProps) {
  const { videoId, pageUrl, reviewer } = feedback;

  return (
    <div className="flex items-center justify-between gap-5 rounded-lg border px-3 py-2 text-sm">
      <dl className="flex min-w-0 items-center gap-5">
        {videoId !== null && (
          <Source label="Video">
            <FeedbackVideoLink
              feedbackId={feedback.id}
              videoId={videoId}
              videoTitle={feedback.videoTitle}
            />
            {feedback.startMs !== null && (
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {formatFeedbackTime(feedback.startMs, feedback.endMs)}
              </span>
            )}
          </Source>
        )}
        {videoId === null && pageUrl && (
          <Source label="Page">
            <FeedbackPageLink pageUrl={pageUrl} textClassName="truncate" />
          </Source>
        )}
        <Source label="Reported by" className="max-w-1/2 shrink-0">
          <Link
            href={`/users/${reviewer.id}`}
            className="truncate hover:underline"
            title={reviewer.name}
          >
            {reviewer.name}
          </Link>
        </Source>
      </dl>
      {feedback.voiceConversationId && (
        <Button
          variant="link"
          className="h-auto gap-1 p-0 font-normal has-[>svg]:px-0"
          onClick={onViewConversation}
        >
          <MessageSquare className="size-3.5" aria-hidden />
          Conversation
        </Button>
      )}
    </div>
  );
}

type SourceProps = {
  label: string;
  className?: string;
  children: ReactNode;
};

function Source({ label, className, children }: SourceProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <dt className="shrink-0 text-xs font-medium text-muted-foreground">
        {label}
      </dt>
      <dd className="flex min-w-0 items-center gap-1.5">{children}</dd>
    </div>
  );
}
