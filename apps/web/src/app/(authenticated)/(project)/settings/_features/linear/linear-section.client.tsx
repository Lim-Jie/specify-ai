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
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import Link from "next/link";
import { TeamPicker } from "./link-team/team-picker.client";
import { LinkedTeamView } from "./linked-team-view.client";

type LinearSectionProps = {
  projectId: string;
};

export function LinearSection({ projectId }: LinearSectionProps) {
  const { data: activeOrg } = useActiveOrganization();
  const { canAccess } = usePlanGate();

  if (!canAccess("linearIntegration")) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Linear integration is available on paid plans.
        </p>
        <Button className="w-fit" asChild>
          <a href="/account/billing">Upgrade your plan</a>
        </Button>
      </div>
    );
  }

  return <LinearSectionInner orgId={activeOrg?.id} projectId={projectId} />;
}

type LinearSectionInnerProps = {
  orgId: string | undefined;
  projectId: string;
};

function LinearSectionInner({ orgId, projectId }: LinearSectionInnerProps) {
  const trpc = useTRPC();

  const installationQuery = useQuery(
    trpc.authenticated.integrations.linear.getInstallation.queryOptions(
      undefined,
      { enabled: !!orgId },
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load Linear integration. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Empty: (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Connect Linear in organization settings to link a team.
        </p>
        <Button variant="link" className="w-fit px-0" asChild>
          <a href="/integrations">Go to integrations</a>
        </Button>
      </div>
    ),
    Success: ({ data: installation }) => {
      const needsReconnect = installation.healthState === "reconnect_required";
      return (
        <div className="flex flex-col gap-4">
          {needsReconnect && (
            <Alert variant="destructive">
              <AlertTitle>Linear is no longer connected</AlertTitle>
              <AlertDescription>
                New comments do not reach Linear until it is reconnected.
                <Link
                  href="/integrations"
                  className="underline underline-offset-4"
                >
                  Go to integrations
                </Link>
              </AlertDescription>
            </Alert>
          )}
          <LinkOrPickTeam
            projectId={projectId}
            workspaceUrlKey={installation.linearOrgUrlKey}
            needsReconnect={needsReconnect}
          />
        </div>
      );
    },
  });
}

type LinkOrPickTeamProps = {
  projectId: string;
  workspaceUrlKey: string;
  /** Linear lists no teams until then, but an existing link can be changed. */
  needsReconnect: boolean;
};

function LinkOrPickTeam({
  projectId,
  workspaceUrlKey,
  needsReconnect,
}: LinkOrPickTeamProps) {
  const trpc = useTRPC();

  const linkQuery = useQuery(
    trpc.authenticated.projects.linear.getLink.queryOptions({ projectId }),
  );

  const teamsQuery = useQuery(
    trpc.authenticated.projects.linear.listTeams.queryOptions(undefined, {
      enabled: !linkQuery.data && !needsReconnect,
    }),
  );

  return matchQueryStatus(linkQuery, {
    Loading: <Skeleton className="h-32 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load Linear team link. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Success: ({ data: link }) => {
      if (link) {
        return (
          <LinkedTeamView
            projectId={projectId}
            link={link}
            workspaceUrlKey={workspaceUrlKey}
            needsReconnect={needsReconnect}
          />
        );
      }
      if (needsReconnect) {
        return (
          <p className="text-sm text-muted-foreground">
            Reconnect it to link a team.
          </p>
        );
      }
      return matchQueryStatus(teamsQuery, {
        Loading: <Skeleton className="h-32 w-full" />,
        Errored: (error) => (
          <Alert variant="destructive">
            <AlertTitle>Failed to load your Linear teams</AlertTitle>
            <AlertDescription>{getErrorMessage(error)}</AlertDescription>
          </Alert>
        ),
        Success: ({ data: teams }) => (
          <TeamPicker projectId={projectId} teams={teams ?? []} />
        ),
      });
    },
  });
}
