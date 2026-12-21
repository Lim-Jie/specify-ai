"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { FolderOpen } from "lucide-react";
import { FeedbackStatusCard } from "./feedback-status-card.client";
import { ProjectUsageCard } from "./project-usage-card.client";
import { RecentFeedback } from "./recent-feedback.client";
import { ReviewerActivityList } from "./reviewer-activity-list.client";

export function HomePage() {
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
            Choose a project from the sidebar to see how it is doing.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <DashboardPageContent breadcrumbs={[{ label: "Home" }]}>
      <DashboardSideLayout
        // Another Project starts at its own current month.
        key={activeProject.id}
        side={
          <div className="flex flex-col gap-6">
            <FeedbackStatusCard projectId={activeProject.id} />
            <ReviewerActivityList projectId={activeProject.id} />
          </div>
        }
      >
        <ProjectUsageCard projectId={activeProject.id} />
        <RecentFeedback projectId={activeProject.id} />
      </DashboardSideLayout>
    </DashboardPageContent>
  );
}
