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
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertCircle, MessagesSquare } from "lucide-react";
import { useQueryState } from "nuqs";
import { useState } from "react";

import { ConversationsTable } from "./conversations-table.client";

type ConversationsListProps = {
  projectId: string;
};

const PAGE_SIZE = 50;
const SKELETON_ROWS = 4;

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
    Loading: (
      <div className="flex flex-col gap-2">
        {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    ),
    Errored: (error) => (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertCircle />
          </EmptyMedia>
          <EmptyTitle>Failed to load conversations</EmptyTitle>
          <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    dataKey: "reviewers",
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessagesSquare />
          </EmptyMedia>
          <EmptyTitle>No conversations yet</EmptyTitle>
          <EmptyDescription>
            What your users say to the voice assistant will appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data }) => (
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <ReviewerFilter
            reviewers={data.reviewers}
            value={reviewerId}
            onChange={(next) => void setReviewerId(next)}
          />
        </div>
        {data.conversations.length > 0 ? (
          <ConversationsTable conversations={data.conversations} />
        ) : (
          <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
            No conversations with this user.
          </p>
        )}
        {data.hasMore && (
          <Button
            variant="outline"
            size="sm"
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
