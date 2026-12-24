"use client";

import { Breadcrumbs } from "@/app/_components/dashboard/breadcrumbs.client";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useSelectedLayoutSegment } from "next/navigation";
import { ActiveOrganizationName } from "../sidebar/organization/active-organization-name.client";

/** The path of the page, from the Project or the Organization it belongs to. */
export function HeaderPath() {
  // The folder of the page under this layout, so a new page needs no entry here.
  const folder = useSelectedLayoutSegment();

  // The user's own pages belong to neither.
  if (folder === "account") return <Breadcrumbs />;

  return (
    <Breadcrumbs
      root={
        folder === "(project)" ? (
          <ActiveProjectName />
        ) : (
          <ActiveOrganizationName />
        )
      }
    />
  );
}

function ActiveProjectName() {
  const { activeProject, projectsQuery } = useActiveProject();

  return matchQueryStatus(projectsQuery, {
    Loading: <Skeleton className="h-4 w-24" />,
    // The sidebar shows what failed.
    Errored: <>Project</>,
    Empty: <>No project</>,
    Success: () => <>{activeProject?.name}</>,
  });
}
