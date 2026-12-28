"use client";

import { FeedbackStatusPill } from "@/app/_domains/feedback/_components/feedback-status-pill";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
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
    <section className="flex flex-col gap-3 border-t pt-5">
      <h3 className="text-sm font-medium">Timeline</h3>
      {matchQueryStatus(timelineQuery, {
        Loading: (
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-6.5 w-16 rounded-full" />
            <Skeleton className="h-4 w-28" />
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
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <FeedbackStatusPill
          status={entry.status}
          // As large as the Status at the top of the column.
          className="gap-1.5 px-2.5 py-1 text-xs [&>svg]:size-3.5"
        />
        <span className="text-xs text-muted-foreground">
          {entry.enteredAt ? (
            <EnteredAt date={entry.enteredAt} />
          ) : (
            "Time not recorded"
          )}
        </span>
      </div>
      {next && (
        // The line stands under the middle of the badges' icons.
        <div className="flex items-center gap-3 py-1 pl-4.25">
          <span aria-hidden className="h-6 w-0.75 rounded-full bg-border" />
          {entry.enteredAt && next.enteredAt && (
            <span className="text-xs text-muted-foreground">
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
