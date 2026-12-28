import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Attaches and detaches the links of a Feedback, wherever it is listed. */
export function useFeedbackLinkMutations() {
  const { feedback, video } = useTRPC().authenticated.projects;
  const queryClient = useQueryClient();
  // The Video page reads the same Feedback through its own query.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: feedback.list.pathKey() }),
      queryClient.invalidateQueries({ queryKey: video.get.pathKey() }),
    ]);

  const addLink = useMutation(
    // The form that sent the address shows why it was refused.
    feedback.addLink.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("GitHub link added.");
      },
    }),
  );
  const deleteLink = useMutation(
    feedback.deleteLink.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("GitHub link removed.");
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return { addLink, deleteLink };
}
