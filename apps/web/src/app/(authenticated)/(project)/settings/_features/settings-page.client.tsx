"use client";

import { SettingsSkeleton } from "@/app/(authenticated)/_components/settings-section";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { Skeleton } from "@workspace/ui/components/skeleton";

import { ProjectSettingsTab } from "./project-settings-tab.client";

export function SettingsPage() {
  return (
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
  );
}
