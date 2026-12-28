"use client";

import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FolderOpen } from "lucide-react";
import { UsageError } from "../usage-error";
import { UsageHeading } from "../usage-heading";
import { ProjectUsageCard } from "./project-usage-card.client";

/** The usage of the active Project alone. */
export function ProjectUsageSection() {
  const { activeProject, projectsQuery } = useActiveProject();

  return (
    <section aria-label="Project usage" className="flex flex-col gap-4">
      {matchQueryStatus(projectsQuery, {
        Loading: LOADING,
        Errored: (error) => <UsageError error={error} />,
        Empty: <NoProjects />,
        Success: () =>
          activeProject ? (
            <>
              <UsageHeading
                name={activeProject.name}
                description={DESCRIPTION}
              />
              <ProjectUsageCard
                // Another Project starts at its own current month.
                key={activeProject.id}
                projectId={activeProject.id}
              />
            </>
          ) : (
            LOADING
          ),
      })}
    </section>
  );
}

const DESCRIPTION = "This project only.";

const LOADING = (
  <>
    <UsageHeading name={undefined} description={DESCRIPTION} />
    <Skeleton className="h-96 w-full rounded-xl" />
  </>
);

function NoProjects() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderOpen />
        </EmptyMedia>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          Create a project to see its token usage.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
