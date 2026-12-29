"use client";

import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { LIVE_REFRESH_MS, useLiveRefresh } from "@/app/_hooks/use-live-refresh";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/** Keeps the open page of the active Project up to date. Renders nothing. */
export function ProjectLiveUpdates() {
  const { activeProject } = useActiveProject();
  if (!activeProject) return null;

  // Keyed, so switching Projects is not read as a change.
  return <LiveUpdates key={activeProject.id} projectId={activeProject.id} />;
}

type LiveUpdatesProps = {
  projectId: string;
};

function LiveUpdates({ projectId }: LiveUpdatesProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const projects = trpc.authenticated.projects;

  const { data: activity } = useQuery(
    projects.getActivity.queryOptions(
      { projectId },
      { refetchInterval: LIVE_REFRESH_MS },
    ),
  );

  const refresh = (queryKeys: (readonly unknown[])[]) => {
    for (const queryKey of queryKeys) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  useLiveRefresh(activity?.feedback, () =>
    refresh([
      projects.feedback.list.queryKey({ projectId }),
      projects.feedback.countNew.queryKey({ projectId }),
      projects.feedback.listSources.queryKey({ projectId }),
      projects.feedback.listArchived.queryKey({ projectId }),
      projects.feedback.listTickets.queryKey({ projectId }),
      projects.feedback.listTicketReporters.queryKey({ projectId }),
      // The one an open comment shows beside its Status.
      projects.feedback.getTimeline.pathKey(),
      // A conversation shows the Feedback it produced.
      projects.conversation.pathKey(),
      projects.reviewer.pathKey(),
      trpc.authenticated.console.pathKey(),
    ]),
  );
  useLiveRefresh(activity?.conversations, () =>
    refresh([
      projects.conversation.pathKey(),
      projects.reviewer.pathKey(),
      projects.getUsage.pathKey(),
      trpc.authenticated.usage.pathKey(),
      trpc.authenticated.console.pathKey(),
    ]),
  );

  return null;
}
