"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { CommentPhasesCard } from "./comment-phases-card.client";
import {
  RecentFeedback,
  RecentFeedbackSkeleton,
} from "./recent-feedback.client";
import { RecentUsageCard } from "./recent-usage-card.client";
import { ReviewerActivityList } from "./reviewer-activity-list.client";

export function HomePage() {
  return (
    <DashboardPageContent title="Home" breadcrumbs={[{ label: "Home" }]}>
      <ActiveProjectContent
        loading={<HomeSkeleton />}
        emptyDescription="Choose a project from the sidebar to see how it is doing."
      >
        {({ id: projectId }) => (
          <DashboardSideLayout
            // Nothing of one Project stays on screen for another.
            key={projectId}
            side={
              <div className="flex flex-col gap-6">
                <RecentUsageCard projectId={projectId} />
                <ReviewerActivityList projectId={projectId} />
              </div>
            }
          >
            <div className="flex flex-col gap-12">
              <CommentPhasesCard projectId={projectId} />
              <RecentFeedback projectId={projectId} />
            </div>
          </DashboardSideLayout>
        )}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}

function HomeSkeleton() {
  return (
    <DashboardSideLayout
      side={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <div className="flex flex-col gap-12">
        <Skeleton className="h-45 w-full rounded-xl" />
        <div className="flex flex-col gap-4">
          <RecentFeedbackSkeleton />
        </div>
      </div>
    </DashboardSideLayout>
  );
}
