"use client";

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

  const conversationsQuery = useQuery(
    trpc.authenticated.projects.conversation.list.queryOptions(
      { projectId, limit },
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
    dataKey: "conversations",
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessagesSquare />
          </EmptyMedia>
          <EmptyTitle>No conversations yet</EmptyTitle>
          <EmptyDescription>
            What reviewers say to the voice assistant will appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data }) => (
      <div className="flex flex-col gap-4">
        <ConversationsTable conversations={data.conversations} />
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
