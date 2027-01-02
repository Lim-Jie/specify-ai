"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardPageHeader } from "@/app/_components/dashboard/dashboard-page-header";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import Link from "next/link";

import { TranscriptSkeleton } from "../_components/transcript-skeleton";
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
      title={conversationQuery.data?.reviewer.name}
      description={conversationQuery.data?.createdAt.toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric", year: "numeric" },
      )}
      breadcrumbs={[
        { label: "Users", link: "/users" },
        { label: "Conversations", link: "/conversations" },
        { label: conversationQuery.data?.reviewer.name ?? "Conversation" },
      ]}
    >
      {matchQueryStatus(conversationQuery, {
        Loading: (
          <>
            {/* The name of the user and the day. */}
            <div className="mb-7 flex flex-col gap-1.5">
              <Skeleton className="h-8 w-56 md:h-9" />
              <Skeleton className="h-5.75 w-28" />
            </div>
            <DashboardSideLayout
              side={<Skeleton className="h-48 w-full rounded-xl" />}
              sideOnPhone="below"
            >
              <TranscriptSkeleton />
            </DashboardSideLayout>
          </>
        ),
        Errored: (error) => (
          <>
            <DashboardPageHeader title="Conversation" />
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Failed to load conversation</EmptyTitle>
                <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </>
        ),
        Empty: (
          <>
            <DashboardPageHeader title="Conversation" />
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Conversation not found</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </>
        ),
        Success: ({ data: { messages, reviewer, feedback } }) => (
          <DashboardSideLayout
            side={
              <div className="flex flex-col gap-8">
                <Link
                  href={`/users/${reviewer.id}`}
                  className="flex items-center gap-3 self-start rounded-md ring-ring outline-none hover:underline focus-visible:ring-2"
                >
                  <ReviewerAvatar reviewer={reviewer} size={40} />
                  <span className="min-w-0 truncate text-base font-medium">
                    {reviewer.name}
                  </span>
                </Link>
                <ConversationFeedbackList feedback={feedback} />
              </div>
            }
            sideOnPhone="below"
          >
            <ConversationTranscript messages={messages} reviewer={reviewer} />
          </DashboardSideLayout>
        ),
      })}
    </DashboardPageContent>
  );
}
