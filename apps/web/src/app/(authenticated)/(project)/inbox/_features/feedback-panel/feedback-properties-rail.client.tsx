"use client";

import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AssigneeSelect } from "./assignee-select.client";
import { FeedbackPageLink, FeedbackVideoLink } from "./feedback-place-link";
import { FeedbackTimeline } from "./feedback-timeline.client";
import { RequestTypeSelect } from "./request-type-select.client";
import { StatusSelect } from "./status-select.client";
import { StatusTimeline } from "./status-timeline.client";
import { TrackersSection } from "./trackers-section.client";

type FeedbackItem = ListFeedbackOutput[number];

type FeedbackPropertiesRailProps = {
  feedback: FeedbackItem;
  projectId: string;
  isLargeScreen: boolean;
};

/**
 * Beside the Feedback: what is worked on every day, the Statuses it has been
 * in, then its Activity. A narrow screen gives each property one line, among
 * them the Reviewer and the page, and leaves the trackers to More info.
 */
export function FeedbackPropertiesRail({
  feedback,
  projectId,
  isLargeScreen,
}: FeedbackPropertiesRailProps) {
  return (
    <aside
      aria-label="Properties and activity"
      className="flex min-w-0 flex-col gap-5 border-t bg-muted/30 p-5 lg:col-start-2 lg:row-span-full lg:row-start-1 lg:border-t-0 lg:border-l lg:pt-12"
    >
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
        {!isLargeScreen && <SourceProperties feedback={feedback} />}
      </dl>

      {isLargeScreen && (
        <TrackersSection feedback={feedback} projectId={projectId} />
      )}

      <StatusTimeline feedbackId={feedback.id} />
      <FeedbackTimeline feedbackId={feedback.id} />
    </aside>
  );
}

type SourcePropertiesProps = {
  feedback: FeedbackItem;
};

/** Who left the Feedback and where, which a wide screen says under its text. */
function SourceProperties({ feedback }: SourcePropertiesProps) {
  const { reviewer, videoId, pageUrl } = feedback;

  return (
    <>
      <Property label="User">
        <div className="flex max-w-full flex-col items-start gap-1 py-1.5">
          <Link
            href={`/users/${reviewer.id}`}
            className="flex max-w-full items-center gap-1.5 hover:underline"
          >
            <ReviewerAvatar reviewer={reviewer} size={20} />
            <span className="truncate" title={reviewer.name}>
              {reviewer.name}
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
      </Property>
      {videoId !== null && (
        <Property label="Video">
          <div className="flex max-w-full flex-col gap-1 py-1.5">
            <FeedbackVideoLink
              feedbackId={feedback.id}
              videoId={videoId}
              videoTitle={feedback.videoTitle}
            />
            {feedback.startMs !== null && (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {formatFeedbackTime(feedback.startMs, feedback.endMs)}
              </span>
            )}
          </div>
        </Property>
      )}
      {videoId === null && pageUrl && (
        <Property label="Page">
          <FeedbackPageLink
            pageUrl={pageUrl}
            textClassName="line-clamp-2 wrap-anywhere"
          />
        </Property>
      )}
    </>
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
