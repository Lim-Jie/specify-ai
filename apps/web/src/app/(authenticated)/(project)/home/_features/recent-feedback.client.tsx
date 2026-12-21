"use client";

import { FeedbackLinkCard } from "@/app/_domains/feedback/_components/feedback-link-card";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { format } from "date-fns";
import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { FeedbackDetailPanel } from "../../inbox/_features/feedback-panel/feedback-detail-panel.client";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import { BOARD_STATUSES, countByStatus } from "../_helpers/count-by-status";
import { FeedbackStatusFilter } from "./feedback-status-filter.client";

type RecentFeedbackProps = {
  projectId: string;
};

const SHOWN = 20;

/** The latest Feedback of everyone, opened in place. The Task board has all. */
export function RecentFeedback({ projectId }: RecentFeedbackProps) {
  const trpc = useTRPC();
  const [selectedFeedbackId, setSelectedFeedbackId] =
    useQueryState("feedbackId");
  const feedbackQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({ projectId }),
  );
  const selectedFeedback =
    feedbackQuery.data?.find((item) => item.id === selectedFeedbackId) ?? null;

  return (
    <section className="flex flex-col gap-3">
      {matchQueryStatus(feedbackQuery, {
        Loading: (
          <>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </>
        ),
        Errored: (error) => (
          <p className="py-8 text-center text-sm text-destructive">
            {getErrorMessage(error)}
          </p>
        ),
        Empty: <FeedbackList feedback={[]} onOpen={setSelectedFeedbackId} />,
        Success: ({ data }) => (
          <FeedbackList
            // Archived ones are off the Task board, so they are off this list.
            feedback={data.filter((item) => item.status !== "closed")}
            onOpen={setSelectedFeedbackId}
          />
        ),
      })}
      <FeedbackDetailPanel
        feedback={selectedFeedback}
        open={selectedFeedback !== null}
        onOpenChange={(open) => {
          if (!open) void setSelectedFeedbackId(null);
        }}
        projectId={projectId}
      />
    </section>
  );
}

type FeedbackListProps = {
  feedback: ListFeedbackOutput;
  onOpen: (feedbackId: string) => void;
};

function FeedbackList({ feedback, onOpen }: FeedbackListProps) {
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(BOARD_STATUSES),
  );
  const shown = status
    ? feedback.filter((item) => item.status === status)
    : feedback;

  return (
    <>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <h2 className="font-medium">
          Comments{" "}
          <span className="text-muted-foreground tabular-nums">
            {feedback.length}
          </span>
        </h2>
        {shown.length > SHOWN && (
          <Link href="/inbox" className="underline underline-offset-4">
            View all
          </Link>
        )}
      </div>
      {feedback.length > 0 && (
        <FeedbackStatusFilter
          counts={countByStatus(feedback)}
          value={status}
          onChange={setStatus}
        />
      )}
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          {feedback.length === 0
            ? "No comments yet."
            : "No comments with this status."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <FeedbackLinkCard
                feedback={{
                  ...item,
                  title: item.comment,
                  imageUrl: item.screenshotAfterUrl ?? item.screenshotUrl,
                }}
                onOpen={() => onOpen(item.id)}
              >
                <span>
                  {item.reviewer.name} · {format(item.createdAt, "MMM d, yyyy")}
                </span>
              </FeedbackLinkCard>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
