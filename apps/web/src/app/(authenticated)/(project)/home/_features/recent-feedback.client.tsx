"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import { FeedbackLinkCard } from "@/app/_domains/feedback/_components/feedback-link-card";
import { countByStatus } from "@/app/_domains/feedback/_helpers/count-by-status";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { FeedbackDetailPanel } from "../../inbox/_features/feedback-panel/feedback-detail-panel.client";
import type { ListFeedbackOutput } from "../../inbox/_services/list-feedback";
import { FeedbackStatusFilter } from "./feedback-status-filter.client";

type RecentFeedbackProps = {
  projectId: string;
};

const SHOWN_AT_FIRST = 20;

/** The Feedback of everyone, the latest first, opened in place. */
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
            // Archived ones are put away, so they are off this list.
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
    parseAsStringLiteral(VisibleFeedbackStatusEnum.options),
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const matching = status
    ? feedback.filter((item) => item.status === status)
    : feedback;
  const shown = isExpanded ? matching : matching.slice(0, SHOWN_AT_FIRST);

  return (
    <>
      <h2 className="text-sm font-medium">
        Comments{" "}
        <span className="text-muted-foreground tabular-nums">
          {feedback.length}
        </span>
      </h2>
      {feedback.length > 0 && (
        <FeedbackStatusFilter
          counts={countByStatus(feedback, VisibleFeedbackStatusEnum.options)}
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
          {shown.map((item) => (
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
                  {item.reviewer.name} · <RelativeTime date={item.createdAt} />
                </span>
              </FeedbackLinkCard>
            </li>
          ))}
        </ul>
      )}
      {shown.length < matching.length && (
        <Button
          variant="outline"
          size="sm"
          className="self-center"
          onClick={() => setIsExpanded(true)}
        >
          Show all {matching.length}
        </Button>
      )}
    </>
  );
}
