"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FolderOpen } from "lucide-react";
import {
  getGuideAddresses,
  type Hosting,
} from "../_helpers/get-guide-addresses";
import { CloudGuide } from "./cloud-guide.client";
import { LocalGuide } from "./local-guide.client";
import { SelfHostedGuide } from "./self-hosted-guide.client";

const HOSTING_LABELS: Record<Hosting, string> = {
  cloud: "Cloud",
  "self-hosted": "Self-hosted",
  local: "Local",
};

type DeveloperDocsPageProps = {
  /** Who runs the dashboard the guide is about. */
  hosting: Hosting;
  /** Where browsers reach this dashboard's voice server, if it has one. */
  voiceUrl: string | null;
  /** The folder a dashboard in development runs from, for the Local guide. */
  checkoutPath?: string | null;
};

export function DeveloperDocsPage({
  hosting,
  voiceUrl,
  checkoutPath = null,
}: DeveloperDocsPageProps) {
  const { activeProject, isPending } = useActiveProject();

  if (isPending) return <Skeleton className="h-96 w-full rounded-xl" />;

  if (!activeProject) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpen />
          </EmptyMedia>
          <EmptyTitle>Select a project</EmptyTitle>
          <EmptyDescription>
            Choose a project from the sidebar to add Specify to its site.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <DashboardPageContent
      breadcrumbs={[
        { label: "Developer docs" },
        { label: HOSTING_LABELS[hosting] },
      ]}
    >
      <ProjectGuide
        projectId={activeProject.id}
        hosting={hosting}
        voiceUrl={voiceUrl}
        checkoutPath={checkoutPath}
      />
    </DashboardPageContent>
  );
}

type ProjectGuideProps = {
  projectId: string;
  hosting: Hosting;
  voiceUrl: string | null;
  checkoutPath: string | null;
};

function ProjectGuide({
  projectId,
  hosting,
  voiceUrl,
  checkoutPath,
}: ProjectGuideProps) {
  const trpc = useTRPC();
  const dashboardOrigin = useInstanceOrigin();
  const { origin, voiceAddress } = getGuideAddresses({
    hosting,
    instanceOrigin: dashboardOrigin,
    voiceUrl,
  });
  const projectQuery = useQuery({
    ...trpc.authenticated.projects.get.queryOptions({ projectId }),
    // The first step can change the Project: its dialog closes with the guide.
    placeholderData: keepPreviousData,
  });

  return matchQueryStatus(projectQuery, {
    Loading: <Skeleton className="h-96 w-full max-w-3xl rounded-xl" />,
    Errored: (error) => (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Failed to load the project</EmptyTitle>
          <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Project not found</EmptyTitle>
        </EmptyHeader>
      </Empty>
    ),
    Success: ({ data: project }) => {
      switch (hosting) {
        case "cloud":
          return (
            <CloudGuide
              project={project}
              origin={origin}
              voiceAddress={voiceAddress}
              dashboardOrigin={dashboardOrigin}
            />
          );
        case "self-hosted":
          return (
            <SelfHostedGuide
              project={project}
              origin={origin}
              voiceAddress={voiceAddress}
              dashboardOrigin={dashboardOrigin}
            />
          );
        case "local":
          return (
            <LocalGuide
              project={project}
              origin={origin}
              voiceAddress={voiceAddress}
              dashboardOrigin={dashboardOrigin}
              checkoutPath={checkoutPath}
            />
          );
      }
    },
  });
}
