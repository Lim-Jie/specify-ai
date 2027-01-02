"use client";

import { ReviewerFilter } from "@/app/_domains/project/_components/reviewer-filter.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useQueryState } from "nuqs";
import { useState } from "react";

import { ConversationsTable } from "./conversations-table.client";

type ConversationsListProps = {
  projectId: string;
};

const PAGE_SIZE = 50;
const SKELETON_ROWS = 10;

export function ConversationsList({ projectId }: ConversationsListProps) {
  const trpc = useTRPC();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [reviewerId, setReviewerId] = useQueryState("user");

  const conversationsQuery = useQuery(
    trpc.authenticated.projects.conversation.list.queryOptions(
      { projectId, reviewerId, limit },
      { placeholderData: keepPreviousData },
    ),
  );

  return matchQueryStatus(conversationsQuery, {
    Loading: <ConversationsSkeleton />,
    Errored: (error) => (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Failed to load conversations</EmptyTitle>
          <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    dataKey: "reviewers",
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No conversations yet</EmptyTitle>
          <EmptyDescription>
            What your users say to the voice assistant will appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data }) => (
      <div className="flex flex-col gap-4">
        <ReviewerFilter
          reviewers={data.reviewers}
          value={reviewerId}
          onChange={(next) => void setReviewerId(next)}
        />
        {data.conversations.length > 0 ? (
          <ConversationsTable conversations={data.conversations} />
        ) : (
          <p className="py-16 text-center text-base text-muted-foreground">
            No conversations with this user.
          </p>
        )}
        {data.hasMore && (
          <Button
            variant="outline"
            className="self-center"
            disabled={conversationsQuery.isPlaceholderData}
            onClick={() => setLimit(limit + PAGE_SIZE)}
          >
            Show more
          </Button>
        )}
      </div>
    ),
  });
}

export function ConversationsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-10 w-full sm:w-48" />
      <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
        {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
          <div key={index} className="flex h-13 items-center gap-6 px-5">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-28 shrink-0" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-32 shrink-0 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
