"use client";

import { FeedbackCommentComposer } from "@/app/_domains/feedback/_components/feedback-comment-composer.client";
import { FeedbackTimelineEntries } from "@/app/_domains/feedback/_components/feedback-timeline-entries.client";
import { TEAM_COMMENT_NOTICE } from "@/app/_domains/feedback/_helpers/feedback-comment-limits";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { toast } from "sonner";

type FeedbackTimelineProps = {
  feedbackId: string;
};

/** The Activity section of the detail panel: the timeline and the comment box. */
export function FeedbackTimeline({ feedbackId }: FeedbackTimelineProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const timelineQueryOptions =
    trpc.authenticated.projects.feedback.getTimeline.queryOptions({
      feedbackId,
    });
  const timelineQuery = useQuery(timelineQueryOptions);
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: timelineQueryOptions.queryKey,
    });

  const addComment = useMutation(
    trpc.authenticated.projects.feedback.addComment.mutationOptions({
      onSettled: refresh,
    }),
  );
  const deleteComment = useMutation(
    trpc.authenticated.projects.feedback.deleteComment.mutationOptions({
      onError: (error) => {
        toast.error(error.message || "The comment could not be deleted.");
      },
      onSettled: refresh,
    }),
  );

  return (
    <section className="flex flex-col gap-3 border-t pt-5">
      <h3 className="text-sm font-medium">Activity</h3>
      {matchQueryStatus(timelineQuery, {
        Loading: (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ),
        Errored: (error) => (
          <p className="text-sm text-muted-foreground">
            {getErrorMessage(error)}
          </p>
        ),
        Success: ({ data }) =>
          data ? (
            <FeedbackTimelineEntries
              entries={data.entries}
              deletingId={
                deleteComment.isPending
                  ? deleteComment.variables.commentId
                  : null
              }
              onDelete={(commentId) =>
                deleteComment.mutate({ feedbackId, commentId })
              }
            />
          ) : (
            <></>
          ),
      })}
      <FeedbackCommentComposer
        notice={TEAM_COMMENT_NOTICE}
        onSubmit={async (body) => {
          await addComment.mutateAsync({ feedbackId, body });
        }}
      />
    </section>
  );
}
