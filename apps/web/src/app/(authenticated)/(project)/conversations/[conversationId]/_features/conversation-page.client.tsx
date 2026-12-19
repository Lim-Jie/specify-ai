"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertCircle } from "lucide-react";

import { ConversationFeedbackList } from "./conversation-feedback-list.client";
import { ConversationTranscript } from "./conversation-transcript.client";

type ConversationPageProps = {
  conversationId: string;
};

export function ConversationPage({ conversationId }: ConversationPageProps) {
  const trpc = useTRPC();

  const conversationQuery = useQuery(
    trpc.authenticated.projects.conversation.get.queryOptions({
      conversationId,
    }),
  );

  return (
    <DashboardPageContent
      breadcrumbs={[
        { label: "Conversations", link: "/conversations" },
        { label: conversationQuery.data?.reviewerName ?? "Conversation" },
      ]}
    >
      {matchQueryStatus(conversationQuery, {
        Loading: (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-7 w-64" />
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="flex flex-col gap-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        ),
        Errored: (error) => (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircle />
              </EmptyMedia>
              <EmptyTitle>Failed to load conversation</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Conversation not found</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ),
        Success: ({ data: conversation }) => (
          <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">
                {conversation.reviewerName}
              </h1>
              <p className="text-sm text-muted-foreground">
                {conversation.createdAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </header>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <ConversationTranscript
                messages={conversation.messages}
                reviewerName={conversation.reviewerName}
              />
              <ConversationFeedbackList feedback={conversation.feedback} />
            </div>
          </div>
        ),
      })}
    </DashboardPageContent>
  );
}
