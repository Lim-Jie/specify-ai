"use client";

import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { readFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { format, isThisYear } from "date-fns";
import type { StatusHistoryEntry } from "../../_helpers/build-status-history";
import { formatStatusDuration } from "../../_helpers/format-status-duration";

type StatusTimelineProps = {
  feedbackId: string;
};

/** The Statuses a Feedback has been in, oldest first, and how long each lasted. */
export function StatusTimeline({ feedbackId }: StatusTimelineProps) {
  const trpc = useTRPC();
  // The read Activity makes too, so the two are one request and refresh together.
  const timelineQuery = useQuery(
    trpc.authenticated.projects.feedback.getTimeline.queryOptions({
      feedbackId,
    }),
  );

  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-base font-semibold">Timeline</h3>
      {matchQueryStatus(timelineQuery, {
        Loading: (
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="ml-auto h-4 w-28" />
          </div>
        ),
        Errored: (error) => (
          <p className="text-sm text-muted-foreground">
            {getErrorMessage(error)}
          </p>
        ),
        Success: ({ data }) => (
          <ol className="flex flex-col">
            {data?.statusHistory.map((entry, index, history) => (
              <StatusStep key={index} entry={entry} next={history[index + 1]} />
            ))}
          </ol>
        ),
      })}
    </section>
  );
}

type StatusStepProps = {
  entry: StatusHistoryEntry;
  next: StatusHistoryEntry | undefined;
};

function StatusStep({ entry, next }: StatusStepProps) {
  const { icon: StatusIcon, iconClassName } = getFeedbackStatusAppearance(
    entry.status,
  );

  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
        <StatusIcon className={cn("size-4 shrink-0", iconClassName)} />
        <span className="font-medium">
          {readFeedbackStatusLabel(entry.status)}
        </span>
        <span className="ml-auto text-muted-foreground tabular-nums">
          {entry.enteredAt ? (
            <EnteredAt date={entry.enteredAt} />
          ) : (
            "Time not recorded"
          )}
        </span>
      </div>
      {next && (
        // The line stands under the middle of the icons.
        <div className="flex items-center gap-4.25 py-1.5 pl-2">
          <span aria-hidden className="h-6 w-px bg-border" />
          {entry.enteredAt && next.enteredAt && (
            <span className="text-sm text-muted-foreground">
              <span className="sr-only">Time in this status: </span>
              {formatStatusDuration(entry.enteredAt, next.enteredAt)}
            </span>
          )}
        </div>
      )}
    </li>
  );
}

type EnteredAtProps = {
  date: Date;
};

function EnteredAt({ date }: EnteredAtProps) {
  return (
    <time
      dateTime={date.toISOString()}
      title={format(date, "MMM d, yyyy, h:mm a")}
    >
      {format(date, isThisYear(date) ? "MMM d, h:mm a" : "MMM d, yyyy, h:mm a")}
    </time>
  );
}
