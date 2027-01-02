"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { CreateReviewerDialog } from "./create/create-reviewer-dialog.client";
import { RecentConversations } from "./recent-conversations.client";
import { ReviewersSkeleton, ReviewersTab } from "./reviewers-tab.client";

export function ReviewersPage() {
  const { activeProject } = useActiveProject();

  return (
    <DashboardPageContent
      title="Users"
      actions={activeProject && <AddUser projectId={activeProject.id} />}
      breadcrumbs={[{ label: "Users" }]}
    >
      <ActiveProjectContent
        loading={
          <DashboardSideLayout
            side={<Skeleton className="h-96 w-full rounded-xl" />}
            sideOnPhone="below"
          >
            <ReviewersSkeleton />
          </DashboardSideLayout>
        }
        emptyDescription="Choose a project from the sidebar to manage its users."
      >
        {(project) => (
          <DashboardSideLayout
            side={<RecentConversations projectId={project.id} />}
            sideOnPhone="below"
          >
            <ReviewersTab project={project} />
          </DashboardSideLayout>
        )}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}

type AddUserProps = {
  projectId: string;
};

/** Left out of an empty list, which has the same button under its text. */
function AddUser({ projectId }: AddUserProps) {
  const trpc = useTRPC();
  const { data: reviewers } = useQuery(
    trpc.authenticated.projects.reviewer.list.queryOptions({ projectId }),
  );

  return reviewers?.length === 0 ? null : (
    <CreateReviewerDialog projectId={projectId} />
  );
}
