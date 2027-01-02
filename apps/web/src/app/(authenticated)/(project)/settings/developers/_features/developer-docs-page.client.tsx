"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Empty, EmptyHeader, EmptyTitle } from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { SettingsNavigation } from "../../_features/settings-navigation.client";
import {
  getGuideAddresses,
  type Hosting,
} from "../_helpers/get-guide-addresses";
import { CloudGuide } from "./cloud-guide.client";
import { LocalGuide } from "./local-guide.client";
import { SelfHostedGuide } from "./self-hosted-guide.client";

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
  return (
    <DashboardPageContent
      title="Settings"
      width="settings"
      breadcrumbs={[
        { label: "Settings", link: "/settings" },
        { label: "Developer docs" },
      ]}
    >
      <SettingsNavigation />
      <ActiveProjectContent
        loading={<GuideSkeleton />}
        emptyDescription="Choose a project from the sidebar to add Specify to its site."
      >
        {(project) => (
          <ProjectGuide
            projectId={project.id}
            hosting={hosting}
            voiceUrl={voiceUrl}
            checkoutPath={checkoutPath}
          />
        )}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}

/** The sentence at the top, and steps with their name beside them. */
function GuideSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-11.5 w-full max-w-3xl" />
      <Skeleton className="h-6.5 w-48" />
      {[1, 2, 3].map((step) => (
        <div key={step} className="grid gap-3 lg:grid-cols-3 lg:gap-8">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-32 w-full rounded-lg lg:col-span-2" />
        </div>
      ))}
    </div>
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
    Loading: <GuideSkeleton />,
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the project</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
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
