import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRefreshFeedback } from "./use-refresh-feedback";

type UseDeleteFeedbackOptions = {
  ticketId: string;
  onDeleted: () => void;
};

export function useDeleteFeedback({
  ticketId,
  onDeleted,
}: UseDeleteFeedbackOptions) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const refreshFeedback = useRefreshFeedback();

  return useMutation(
    trpc.authenticated.projects.feedback.delete.mutationOptions({
      onSuccess: async (_result, { feedbackId }) => {
        onDeleted();
        toast.success(`${ticketId} deleted.`);
        // What was read for it alone, so the refresh does not ask for it again.
        queryClient.removeQueries({
          predicate: ({ queryKey }) =>
            JSON.stringify(queryKey).includes(feedbackId),
        });
        await refreshFeedback();
      },
      onError: (error) => {
        toast.error(error.message || "The item could not be deleted.");
      },
    }),
  );
}
