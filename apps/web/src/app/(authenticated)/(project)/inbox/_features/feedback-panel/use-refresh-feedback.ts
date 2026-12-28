import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQueryClient } from "@tanstack/react-query";

/** Reads again every list and page that shows a Feedback's text or Status. */
export function useRefreshFeedback() {
  const { projects, console: overview } = useTRPC().authenticated;
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      [
        projects.feedback.pathKey(),
        projects.video.pathKey(),
        projects.conversation.pathKey(),
        projects.reviewer.pathKey(),
        overview.pathKey(),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
}
