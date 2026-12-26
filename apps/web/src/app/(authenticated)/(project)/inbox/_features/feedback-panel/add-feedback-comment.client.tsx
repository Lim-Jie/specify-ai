"use client";

import { FeedbackCommentComposer } from "@/app/_domains/feedback/_components/feedback-comment-composer.client";
import { TEAM_COMMENT_NOTICE } from "@/app/_domains/feedback/_helpers/feedback-comment-limits";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

type AddFeedbackCommentProps = {
  feedbackId: string;
};

/** The comment box of the detail panel. What it sends shows up in Activity. */
export function AddFeedbackComment({ feedbackId }: AddFeedbackCommentProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const addComment = useMutation(
    trpc.authenticated.projects.feedback.addComment.mutationOptions({
      // Activity is in another column, where a new entry can be out of view.
      onSuccess: () => toast.success("Comment added."),
      onSettled: () =>
        queryClient.invalidateQueries({
          queryKey: trpc.authenticated.projects.feedback.getTimeline.queryKey({
            feedbackId,
          }),
        }),
    }),
  );

  return (
    <FeedbackCommentComposer
      notice={TEAM_COMMENT_NOTICE}
      onSubmit={async (body) => {
        await addComment.mutateAsync({ feedbackId, body });
      }}
    />
  );
}
