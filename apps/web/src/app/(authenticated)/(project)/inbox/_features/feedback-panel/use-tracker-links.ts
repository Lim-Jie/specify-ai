import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";

/** Which trackers the Project can send a Feedback to. */
export function useTrackerLinks(projectId: string) {
  const { github, linear, jira, trello } = useTRPC().authenticated.projects;

  const gitHubLinkQuery = useQuery(github.getLink.queryOptions({ projectId }));
  const linearLinkQuery = useQuery(linear.getLink.queryOptions({ projectId }));
  const jiraLinkQuery = useQuery(jira.getLink.queryOptions({ projectId }));
  const trelloLinkQuery = useQuery(
    trello.getStoredLink.queryOptions({ projectId }),
  );

  return {
    hasGitHubLink: !!gitHubLinkQuery.data,
    hasLinearLink: !!linearLinkQuery.data,
    hasJiraLink: !!jiraLinkQuery.data,
    hasTrelloLink: !!trelloLinkQuery.data,
  };
}
