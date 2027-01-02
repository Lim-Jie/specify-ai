"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { InboxTabs } from "./inbox-tabs.client";
import { KanbanSkeleton } from "./kanban/kanban-skeleton";
import { NarratedRecordingLimitBanner } from "./narrated-recording-limit-banner.client";

export function InboxContent() {
  return (
    <DashboardPageContent
      title="Task board"
      width="full"
      breadcrumbs={[{ label: "Task board" }]}
    >
      <ActiveProjectContent
        loading={
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-10 w-38" />
              <Skeleton className="h-10 w-full max-w-270" />
            </div>
            <KanbanSkeleton />
          </div>
        }
        emptyDescription="Choose a project from the sidebar to view its feedback inbox."
      >
        {({ id }) => (
          <div className="flex flex-col gap-6">
            <NarratedRecordingLimitBanner />
            <InboxTabs projectId={id} />
          </div>
        )}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}
