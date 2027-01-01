"use client";

import { FeedbackCommentComposer } from "@/app/_domains/feedback/_components/feedback-comment-composer.client";
import {
  FeedbackTimelineEntries,
  type TimelineEntryView,
} from "@/app/_domains/feedback/_components/feedback-timeline-entries.client";
import { CLIENT_COMMENT_NOTICE } from "@/app/_domains/feedback/_helpers/feedback-comment-limits";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { toast } from "sonner";
import { readReviewerIdentity } from "../../_helpers/reviewer-identity";
import { getReviewPageQueryKey } from "./use-review-page-query";
import { sendReviewRequest } from "./send-review-request";

type FeedbackThreadProps = {
  secret: string;
  videoId: string;
  feedbackId: string;
  /** A Reviewer picked a name here and annotations are open. */
  canComment: boolean;
};

function getReviewerHeaders(videoId: string): Record<string, string> {
  const identity = readReviewerIdentity(window.localStorage, videoId);
  return identity ? { "x-reviewer-token": identity.secret } : {};
}

/** The timeline of one Feedback on the review page, with its comment box. */
export function FeedbackThread({
  secret,
  videoId,
  feedbackId,
  canComment,
}: FeedbackThreadProps) {
  const queryClient = useQueryClient();
  const path = `/feedbacks/${encodeURIComponent(feedbackId)}`;
  const queryKey = ["review-timeline", secret, feedbackId];
  const timelineQuery = useQuery({
    queryKey,
    queryFn: () =>
      sendReviewRequest<{ entries: TimelineEntryView[] }>(
        secret,
        `${path}/timeline`,
        { cache: "no-store", headers: getReviewerHeaders(videoId) },
      ),
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      // The card's comment count.
      queryClient.invalidateQueries({
        queryKey: getReviewPageQueryKey(secret),
      }),
    ]);

  const deleteComment = useMutation({
    mutationFn: (commentId: string) =>
      sendReviewRequest<null>(
        secret,
        `${path}/comments/${encodeURIComponent(commentId)}`,
        { method: "DELETE", headers: getReviewerHeaders(videoId) },
      ),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  return (
    <div className="mt-2 mb-2 flex flex-col gap-4 border-t pt-4">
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
                deleteComment.isPending ? deleteComment.variables : null
              }
              onDelete={
                canComment
                  ? (commentId) => deleteComment.mutate(commentId)
                  : undefined
              }
            />
          ) : (
            <></>
          ),
      })}
      {canComment ? (
        <FeedbackCommentComposer
          notice={CLIENT_COMMENT_NOTICE}
          onSubmit={async (body) => {
            await sendReviewRequest(secret, `${path}/comments`, {
              method: "POST",
              headers: {
                ...getReviewerHeaders(videoId),
                "content-type": "application/json",
              },
              body: JSON.stringify({ body }),
            });
            await refresh();
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Leave a comment on the video to pick a name, then you can reply here.
        </p>
      )}
    </div>
  );
}
