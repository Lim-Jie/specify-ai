"use client";

import { TranscriptSkeleton } from "@/app/(authenticated)/(project)/conversations/[conversationId]/_components/transcript-skeleton";
import { ConversationTranscript } from "@/app/(authenticated)/(project)/conversations/[conversationId]/_features/conversation-transcript.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

type FeedbackConversationProps = {
  conversationId: string;
};

/** The voice conversation a Feedback came from, read without leaving it. */
export function FeedbackConversation({
  conversationId,
}: FeedbackConversationProps) {
  const trpc = useTRPC();
  const conversationQuery = useQuery(
    trpc.authenticated.projects.conversation.get.queryOptions({
      conversationId,
    }),
  );

  return matchQueryStatus(conversationQuery, {
    Loading: (
      <>
        <Skeleton className="h-5 w-2/3" />
        <TranscriptSkeleton />
      </>
    ),
    Errored: (error) => (
      <p className="text-base text-muted-foreground">
        {getErrorMessage(error)}
      </p>
    ),
    Success: ({ data: conversation }) =>
      conversation ? (
        <>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <p className="text-muted-foreground">
              {conversation.createdAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
            <Link
              href={`/conversations/${conversationId}`}
              className="inline-flex items-center gap-1 text-primary-text hover:underline"
            >
              Open conversation
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <ConversationTranscript
            messages={conversation.messages}
            reviewer={conversation.reviewer}
          />
        </>
      ) : (
        <></>
      ),
  });
}
