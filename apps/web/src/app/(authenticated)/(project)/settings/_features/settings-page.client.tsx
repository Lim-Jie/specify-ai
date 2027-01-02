"use client";

import { SettingsSkeleton } from "@/app/(authenticated)/_components/settings-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { Skeleton } from "@workspace/ui/components/skeleton";

import { ProjectSettingsTab } from "./project-settings-tab.client";
import { SettingsNavigation } from "./settings-navigation.client";

export function SettingsPage() {
  return (
    <DashboardPageContent
      title="Settings"
      width="settings"
      breadcrumbs={[{ label: "Settings" }]}
    >
      <SettingsNavigation />
      <ActiveProjectContent
        loading={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-6.5 w-48" />
            <SettingsSkeleton rows={5} hasFooter />
          </div>
        }
        emptyDescription="Choose a project from the sidebar to manage its settings."
      >
        {(project) => <ProjectSettingsTab projectId={project.id} />}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}
