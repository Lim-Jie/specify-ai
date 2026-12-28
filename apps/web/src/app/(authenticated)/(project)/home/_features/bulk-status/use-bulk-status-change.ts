import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRefreshFeedback } from "../../../inbox/_features/feedback-panel/use-refresh-feedback";
import type { ListFeedbackOutput } from "../../../inbox/_services/list-feedback";
import {
  BulkStatusEnum,
  type BulkStatusChange,
  getBulkStatusNotice,
} from "../../_helpers/bulk-status-change";

type UseBulkStatusChangeOptions = {
  projectId: string;
  onChanged: () => void;
  /** After a change and after a failure. */
  onSettled: () => void;
};

/**
 * Sets one Status on many comments. The list waits for the server's answer:
 * shown early, the rows would leave a filtered list, and the selection with
 * them, before a failure could be reported.
 */
export function useBulkStatusChange({
  projectId,
  onChanged,
  onSettled,
}: UseBulkStatusChangeOptions) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const refreshFeedback = useRefreshFeedback();

  const mutation = useMutation(
    trpc.authenticated.projects.feedback.updateManyStatus.mutationOptions({
      // Offline, a request would wait for the connection instead of failing.
      networkMode: "always",
      onSuccess: ({ count }, { feedbackIds, status }) => {
        const changedIds = new Set(feedbackIds);
        // The refetch below says the same, but takes a moment longer.
        queryClient.setQueriesData<ListFeedbackOutput>(
          {
            queryKey: trpc.authenticated.projects.feedback.list.queryKey({
              projectId,
            }),
          },
          (list) =>
            list?.map((item) =>
              changedIds.has(item.id) ? { ...item, status } : item,
            ),
        );
        const notice = getBulkStatusNotice({
          status: BulkStatusEnum.parse(status),
          changed: count,
          requested: feedbackIds.length,
        });
        toast[notice.tone](notice.message);
        onChanged();
      },
      onError: () => {
        toast.error(
          "The status was not changed. Your selection is kept, so you can try again.",
        );
      },
      // After a failure too: the write may have landed and its answer not.
      onSettled: () => {
        onSettled();
        void refreshFeedback();
      },
    }),
  );

  return {
    changeStatus: ({ feedbackIds, status }: BulkStatusChange) =>
      mutation.mutate({ projectId, feedbackIds, status }),
    isPending: mutation.isPending,
  };
}
