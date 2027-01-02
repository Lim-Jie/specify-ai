"use client";

import { usePlanGate } from "@/app/_domains/subscription";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ServiceNotice } from "../../_components/service-notice";
import { JiraProjectPicker } from "./link-project/jira-project-picker.client";
import { LinkedJiraProjectView } from "./linked-jira-project-view.client";

type JiraSectionProps = {
  projectId: string;
};

export function JiraSection({ projectId }: JiraSectionProps) {
  const { data: activeOrg } = useActiveOrganization();
  const { canAccess } = usePlanGate();

  if (!canAccess("jiraIntegration")) {
    return (
      <ServiceNotice href="/account/billing" action="Upgrade your plan">
        Jira integration is available on paid plans.
      </ServiceNotice>
    );
  }

  return <JiraSectionInner orgId={activeOrg?.id} projectId={projectId} />;
}

type JiraSectionInnerProps = {
  orgId: string | undefined;
  projectId: string;
};

function JiraSectionInner({ orgId, projectId }: JiraSectionInnerProps) {
  const trpc = useTRPC();

  const installationQuery = useQuery(
    trpc.authenticated.integrations.jira.getInstallation.queryOptions(
      undefined,
      { enabled: !!orgId },
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-8.5 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load Jira integration. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Empty: (
      <ServiceNotice href="/integrations" action="Go to integrations">
        Not connected
      </ServiceNotice>
    ),
    Success: ({ data: installation }) =>
      // A site that was never finalized or lost its authorization cannot serve
      // the pickers, so send the maintainer back to the integrations page.
      installation.healthState === "connected" ? (
        <LinkOrPickJiraProject
          projectId={projectId}
          siteUrl={installation.siteUrl}
        />
      ) : (
        <ServiceNotice href="/integrations" action="Go to integrations">
          The Jira connection needs attention before a Jira project can be
          linked.
        </ServiceNotice>
      ),
  });
}

type LinkOrPickJiraProjectProps = {
  projectId: string;
  siteUrl: string;
};

function LinkOrPickJiraProject({
  projectId,
  siteUrl,
}: LinkOrPickJiraProjectProps) {
  const trpc = useTRPC();

  const linkQuery = useQuery(
    trpc.authenticated.projects.jira.getLink.queryOptions({ projectId }),
  );

  const jiraProjectsQuery = useQuery(
    trpc.authenticated.projects.jira.listProjects.queryOptions(
      { projectId },
      { enabled: !linkQuery.data },
    ),
  );

  return matchQueryStatus(linkQuery, {
    Loading: <Skeleton className="h-32 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load the Jira project link. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Success: ({ data: link }) =>
      link ? (
        <LinkedJiraProjectView
          projectId={projectId}
          link={link}
          siteUrl={siteUrl}
        />
      ) : (
        matchQueryStatus(jiraProjectsQuery, {
          Loading: <Skeleton className="h-32 w-full" />,
          Errored: (error) => (
            <Alert variant="destructive">
              <AlertTitle>Failed to load your Jira projects</AlertTitle>
              <AlertDescription>{getErrorMessage(error)}</AlertDescription>
            </Alert>
          ),
          Success: ({ data: jiraProjects }) => (
            <JiraProjectPicker
              projectId={projectId}
              jiraProjects={jiraProjects ?? []}
            />
          ),
        })
      ),
  });
}
