"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FolderOpen } from "lucide-react";
import { LocalSiteGuide } from "./local-site-guide.client";
import { StagingSiteGuide } from "./staging-site-guide.client";

type Site = "local" | "staging";

const SITE_LABELS: Record<Site, string> = {
  local: "Local site",
  staging: "Staging site",
};

type DeveloperDocsPageProps = {
  /** Where the site to add Specify to runs. */
  site: Site;
};

export function DeveloperDocsPage({ site }: DeveloperDocsPageProps) {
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
      breadcrumbs={[{ label: "Developer docs" }, { label: SITE_LABELS[site] }]}
    >
      <ProjectGuide projectId={activeProject.id} site={site} />
    </DashboardPageContent>
  );
}

type ProjectGuideProps = {
  projectId: string;
  site: Site;
};

function ProjectGuide({ projectId, site }: ProjectGuideProps) {
  const trpc = useTRPC();
  const projectQuery = useQuery(
    trpc.authenticated.projects.get.queryOptions({ projectId }),
  );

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
    Success: ({ data: project }) =>
      site === "local" ? (
        <LocalSiteGuide project={project} />
      ) : (
        <StagingSiteGuide project={project} />
      ),
  });
}
