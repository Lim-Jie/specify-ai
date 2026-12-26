"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatPagePath,
  type getFeedbackDetailSections,
} from "../../_helpers/feedback-detail";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AssigneeSelect } from "./assignee-select.client";
import { FeedbackTimeline } from "./feedback-timeline.client";
import { RequestTypeSelect } from "./request-type-select.client";
import { StatusSelect } from "./status-select.client";

type FeedbackItem = ListFeedbackOutput[number];

type FeedbackPropertiesRailProps = {
  feedback: FeedbackItem;
  sections: ReturnType<typeof getFeedbackDetailSections>;
  className?: string;
};

/** Beside the Feedback: what is worked on every day, then its Activity. */
export function FeedbackPropertiesRail({
  feedback,
  sections,
  className,
}: FeedbackPropertiesRailProps) {
  return (
    <aside aria-label="Properties and activity" className={className}>
      <dl className="flex flex-col gap-1">
        <PropertyRow label="Status">
          <StatusSelect feedbackId={feedback.id} value={feedback.status} />
        </PropertyRow>

        <PropertyRow label="Request type">
          <RequestTypeSelect
            feedbackId={feedback.id}
            value={feedback.requestType}
          />
        </PropertyRow>

        <PropertyRow label="Assignee">
          <AssigneeSelect
            feedbackId={feedback.id}
            value={feedback.assignee?.id ?? null}
          />
        </PropertyRow>

        <PropertyRow label="User">
          <div className="flex max-w-full flex-col gap-1 py-1.5">
            <Link
              href={`/users/${feedback.reviewer.id}`}
              className="flex max-w-full items-center gap-1.5 hover:underline"
            >
              <ReviewerAvatar reviewer={feedback.reviewer} size={20} />
              <span className="truncate" title={feedback.reviewer.name}>
                {feedback.reviewer.name}
              </span>
            </Link>
            {feedback.voiceConversationId && (
              <Link
                href={`/conversations/${feedback.voiceConversationId}`}
                className="text-xs text-primary hover:underline"
              >
                View conversation
              </Link>
            )}
          </div>
        </PropertyRow>

        {sections.video && feedback.videoId && (
          <PropertyRow label="Video">
            <div className="flex max-w-full flex-col gap-1 py-1.5">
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
          </PropertyRow>
        )}

        {sections.page && feedback.pageUrl && (
          <PropertyRow label="Page">
            <a
              href={feedback.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"
              title={feedback.pageUrl}
            >
              <span className="line-clamp-2 wrap-anywhere">
                {formatPagePath(feedback.pageUrl)}
              </span>
              <ExternalLink className="size-3 shrink-0" aria-hidden />
            </a>
          </PropertyRow>
        )}
      </dl>

      <FeedbackTimeline key={feedback.id} feedbackId={feedback.id} />
    </aside>
  );
}

type PropertyRowProps = {
  label: string;
  children: ReactNode;
};

function PropertyRow({ label, children }: PropertyRowProps) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-2">
      <dt className="flex h-8 items-center text-xs text-muted-foreground">
        {label}
      </dt>
      <dd className="flex min-h-8 min-w-0 flex-col items-start justify-center text-sm">
        {children}
      </dd>
    </div>
  );
}
