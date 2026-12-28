import type { ListFeedbackOutput } from "@/app/(authenticated)/(project)/inbox/_services/list-feedback";
import type { ListTicketsOutput } from "@/app/(authenticated)/(project)/tickets/_services/list-tickets";
import { planRankPlacement } from "@/app/(authenticated)/(project)/inbox/_helpers/feedback-rank-placement";
import {
  type BoardStatus,
  getBoardColumnId,
} from "@/app/(authenticated)/(project)/inbox/_helpers/board-columns";
import type { FeedbackStatus, RequestType } from "@/app/_domains/feedback";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// Mirrors the database trigger (ADR-0017): a Status change clears the Rank, so
// the card lands on top of its new column before the list refetches.
function withStatus(feedback: ListFeedbackOutput[number], status: string) {
  if (feedback.status === status) return feedback;
  return { ...feedback, status, rank: null };
}

export function useFeedbackMutations() {
  const { activeProject } = useActiveProject();
  if (!activeProject) {
    throw new Error("useFeedbackMutations requires an active Project.");
  }
  const projectId = activeProject.id;
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const feedbackQueryKey = trpc.authenticated.projects.feedback.list.queryKey({
    projectId,
  });
  const newCountQueryKey =
    trpc.authenticated.projects.feedback.countNew.queryKey({ projectId });
  // Partial input, so every page, search and sort of the archive table matches.
  const archivedQueryKey =
    trpc.authenticated.projects.feedback.listArchived.queryKey({ projectId });
  // The same for the Tickets page.
  const ticketsQueryKey =
    trpc.authenticated.projects.feedback.listTickets.queryKey({ projectId });
  // The Video page reads the same Feedback through its own query.
  const videoQueryKey = trpc.authenticated.projects.video.get.pathKey();

  // The sidebar badge counts New Feedback, and a status change can move
  // Feedback into the Archive, so every status change refreshes both.
  const invalidateAfterStatusChange = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: feedbackQueryKey }),
      queryClient.invalidateQueries({ queryKey: newCountQueryKey }),
      queryClient.invalidateQueries({ queryKey: archivedQueryKey }),
      queryClient.invalidateQueries({ queryKey: ticketsQueryKey }),
      queryClient.invalidateQueries({ queryKey: videoQueryKey }),
      // Every open timeline: a Status change adds an entry to each it touched.
      queryClient.invalidateQueries({
        queryKey: trpc.authenticated.projects.feedback.getTimeline.pathKey(),
      }),
    ]);

  const updateStatus = useMutation(
    trpc.authenticated.projects.feedback.updateStatus.mutationOptions({
      onMutate: async ({ feedbackId, status }) => {
        const queryKeys = [feedbackQueryKey, ticketsQueryKey];
        await Promise.all(
          queryKeys.map((queryKey) => queryClient.cancelQueries({ queryKey })),
        );
        const previous = queryKeys.flatMap((queryKey) =>
          queryClient.getQueriesData({ queryKey }),
        );

        // Every copy of the list: the Tickets page reads the open one alone.
        queryClient.setQueriesData<ListFeedbackOutput>(
          { queryKey: feedbackQueryKey },
          (old) =>
            old?.map((f) => (f.id === feedbackId ? withStatus(f, status) : f)),
        );
        queryClient.setQueriesData<ListTicketsOutput>(
          { queryKey: ticketsQueryKey },
          (old) =>
            old && {
              ...old,
              tickets: old.tickets.map((ticket) =>
                ticket.id === feedbackId ? { ...ticket, status } : ticket,
              ),
            },
        );

        return { previous };
      },
      onError: (_err, _vars, context) => {
        for (const [queryKey, data] of context?.previous ?? []) {
          queryClient.setQueryData(queryKey, data);
        }
        toast.error("Failed to update status.");
      },
      onSettled: invalidateAfterStatusChange,
    }),
  );

  const bulkUpdateStatus = useMutation(
    trpc.authenticated.projects.feedback.updateManyStatus.mutationOptions({
      onMutate: async ({ feedbackIds, status }) => {
        await queryClient.cancelQueries({ queryKey: feedbackQueryKey });
        const previous = queryClient.getQueryData(feedbackQueryKey);
        const idSet = new Set(feedbackIds);

        queryClient.setQueryData(
          feedbackQueryKey,
          (old: ListFeedbackOutput | undefined) =>
            old?.map((f) => (idSet.has(f.id) ? withStatus(f, status) : f)),
        );

        return { previous };
      },
      onError: (_err, _vars, context) => {
        if (context?.previous) {
          queryClient.setQueryData(feedbackQueryKey, context.previous);
        }
        toast.error("Failed to update status.");
      },
      onSettled: invalidateAfterStatusChange,
    }),
  );

  const move = useMutation(
    trpc.authenticated.projects.feedback.move.mutationOptions({
      onMutate: async ({ feedbackId, status, beforeId, afterId }) => {
        await queryClient.cancelQueries({ queryKey: feedbackQueryKey });
        const previous =
          queryClient.getQueryData<ListFeedbackOutput>(feedbackQueryKey);

        // The server recomputes the keys from fresh data. These only place the
        // card until the list refetches.
        if (previous) {
          const writes = planRankPlacement({
            column: previous.filter(
              (f) => getBoardColumnId(f.status) === getBoardColumnId(status),
            ),
            movedId: feedbackId,
            beforeId,
            afterId,
          });
          const keys = new Map(writes.map((w) => [w.feedbackId, w.key]));
          queryClient.setQueryData(
            feedbackQueryKey,
            previous.map((f) => {
              const key = keys.get(f.id);
              const moved = f.id === feedbackId ? { ...f, status } : f;
              return key === undefined ? moved : { ...moved, rank: key };
            }),
          );
        }

        return { previous };
      },
      onError: (_err, _vars, context) => {
        if (context?.previous) {
          queryClient.setQueryData(feedbackQueryKey, context.previous);
        }
        toast.error("Failed to move feedback.");
      },
      // A move to another column is a Status change, so the New count may move.
      onSettled: invalidateAfterStatusChange,
    }),
  );

  const updateAssignee = useMutation(
    trpc.authenticated.projects.feedback.updateAssignee.mutationOptions({
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: feedbackQueryKey }),
          queryClient.invalidateQueries({ queryKey: ticketsQueryKey }),
          queryClient.invalidateQueries({ queryKey: videoQueryKey }),
        ]),
      onError: () => {
        toast.error("Failed to update assignee.");
      },
    }),
  );

  const updateRequestType = useMutation(
    trpc.authenticated.projects.feedback.updateRequestType.mutationOptions({
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: feedbackQueryKey }),
          queryClient.invalidateQueries({ queryKey: ticketsQueryKey }),
          queryClient.invalidateQueries({ queryKey: videoQueryKey }),
        ]),
      onError: () => {
        toast.error("Failed to update request type.");
      },
    }),
  );

  return {
    updateStatus: (feedbackId: string, status: FeedbackStatus) =>
      updateStatus.mutate({ feedbackId, status }),
    bulkUpdateStatus: (feedbackIds: string[], status: FeedbackStatus) =>
      bulkUpdateStatus.mutate({ projectId, feedbackIds, status }),
    moveFeedback: (
      feedbackId: string,
      status: BoardStatus,
      beforeId: string | null,
      afterId: string | null,
    ) => move.mutate({ projectId, feedbackId, status, beforeId, afterId }),
    updateAssignee: (feedbackId: string, assigneeId: string | null) =>
      updateAssignee.mutate({ feedbackId, assigneeId }),
    /** Who the last assignment is for until it shows, null for nobody. */
    pendingAssigneeId: updateAssignee.isPending
      ? updateAssignee.variables.assigneeId
      : undefined,
    updateRequestType: (feedbackId: string, requestType: RequestType | null) =>
      updateRequestType.mutate({ feedbackId, requestType }),
  };
}
