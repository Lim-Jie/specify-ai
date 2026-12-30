import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Links a channel to the Project, chosen from the list or by its link. The
 * caller shows a refusal where the choice was made.
 */
export function useLinkSlackChannel(projectId: string) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.authenticated.projects.slack.linkChannel.mutationOptions({
      onSuccess: async ({ channelName }) => {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: trpc.authenticated.projects.slack.getLink.queryKey({
              projectId,
            }),
          }),
          queryClient.invalidateQueries({
            queryKey:
              trpc.authenticated.integrations.slack.getInstallation.queryKey(),
          }),
        ]);
        toast.success(`New comments are announced in #${channelName}.`);
      },
    }),
  );
}
