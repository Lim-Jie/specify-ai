"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { Button } from "@workspace/ui/components/button";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatPagePath,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AssigneeSelect } from "./assignee-select.client";
import { CopyFeedbackMarkdown } from "./copy-feedback-markdown.client";
import { FeedbackTimeline } from "./feedback-timeline.client";
import { RequestTypeSelect } from "./request-type-select.client";
import { StatusSelect } from "./status-select.client";
import { TrackersSection } from "./trackers-section.client";

type FeedbackItem = ListFeedbackOutput[number];

type FeedbackPropertiesRailProps = {
  feedback: FeedbackItem;
  sections: ReturnType<typeof getFeedbackDetailSections>;
  projectId: string;
  isLargeScreen: boolean;
  onViewConversation: () => void;
};

/**
 * Beside the Feedback: what is worked on every day, then its Activity. A
 * narrow screen gives each property one line, and leaves the trackers and Copy
 * markdown to More info.
 */
export function FeedbackPropertiesRail({
  feedback,
  sections,
  projectId,
  isLargeScreen,
  onViewConversation,
}: FeedbackPropertiesRailProps) {
  const place = sections.video ? (
    <VideoProperty feedback={feedback} />
  ) : (
    <PageProperty pageUrl={feedback.pageUrl} />
  );

  return (
    <aside
      aria-label="Properties and activity"
      className="flex min-w-0 flex-col gap-5 border-t bg-muted/30 p-5 lg:col-start-2 lg:row-span-full lg:row-start-1 lg:border-t-0 lg:border-l lg:pt-12"
    >
      <div className="flex flex-col gap-1 lg:gap-5">
        <dl className="flex flex-col gap-1 lg:gap-5">
          <Property label="Status">
            <StatusSelect feedbackId={feedback.id} value={feedback.status} />
          </Property>
          <Property label="Request type">
            <RequestTypeSelect
              feedbackId={feedback.id}
              value={feedback.requestType}
            />
          </Property>
          <Property label="Assignee">
            <AssigneeSelect
              feedbackId={feedback.id}
              value={feedback.assignee?.id ?? null}
            />
          </Property>
        </dl>

        {isLargeScreen && (
          <>
            <TrackersSection feedback={feedback} projectId={projectId} />
            <div className="h-px bg-border" />
          </>
        )}

        <dl className="flex flex-col gap-1 lg:gap-5">
          {isLargeScreen && place}
          <Property label="User">
            <div className="flex max-w-full flex-col items-start gap-1 py-1.5 lg:py-0">
              <Link
                href={`/users/${feedback.reviewer.id}`}
                className="flex max-w-full items-center gap-1.5 hover:underline"
              >
                <ReviewerAvatar reviewer={feedback.reviewer} size={20} />
                <span className="truncate" title={feedback.reviewer.name}>
                  {feedback.reviewer.name}
                </span>
              </Link>
              {feedback.voiceConversationId &&
                (isLargeScreen ? (
                  <Button
                    variant="link"
                    className="h-auto p-0 font-normal"
                    onClick={onViewConversation}
                  >
                    View conversation
                  </Button>
                ) : (
                  <Link
                    href={`/conversations/${feedback.voiceConversationId}`}
                    className="text-xs text-primary hover:underline"
                  >
                    View conversation
                  </Link>
                ))}
            </div>
          </Property>
          {!isLargeScreen && place}
        </dl>

        {isLargeScreen && (
          <CopyFeedbackMarkdown
            projectId={projectId}
            feedbackId={feedback.id}
          />
        )}
      </div>

      <FeedbackTimeline feedbackId={feedback.id} />
    </aside>
  );
}

type VideoPropertyProps = {
  feedback: FeedbackItem;
};

function VideoProperty({ feedback }: VideoPropertyProps) {
  return (
    <Property label="Video">
      <div className="flex max-w-full flex-col gap-1 py-1.5 lg:py-0">
        <Link
          href={`/videos/${feedback.videoId}?feedbackId=${feedback.id}`}
          className="max-w-full text-primary hover:underline"
          title={feedback.videoTitle ?? undefined}
        >
          <span className="block truncate">{feedback.videoTitle}</span>
        </Link>
        {feedback.startMs !== null && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {formatFeedbackTime(feedback.startMs, feedback.endMs)}
          </span>
        )}
      </div>
    </Property>
  );
}

type PagePropertyProps = {
  pageUrl: string | null;
};

function PageProperty({ pageUrl }: PagePropertyProps) {
  if (!pageUrl) return null;

  return (
    <Property label="Page">
      <a
        href={pageUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"
        title={pageUrl}
      >
        <span className="line-clamp-2 wrap-anywhere">
          {formatPagePath(pageUrl)}
        </span>
        <ExternalLink className="size-3 shrink-0" aria-hidden />
      </a>
    </Property>
  );
}

type PropertyProps = {
  label: string;
  children: ReactNode;
};

/** Its name on the left of the value, or above it on a wide screen. */
function Property({ label, children }: PropertyProps) {
  return (
    <div className="relative grid grid-cols-[5rem_minmax(0,1fr)] gap-x-2 lg:grid-cols-1 lg:gap-y-1.5">
      <dt className="flex h-8 items-center text-xs text-muted-foreground lg:h-auto lg:font-medium lg:uppercase">
        {label}
      </dt>
      <dd className="flex min-h-8 min-w-0 flex-col items-start justify-center text-sm lg:min-h-0">
        {children}
      </dd>
    </div>
  );
}
