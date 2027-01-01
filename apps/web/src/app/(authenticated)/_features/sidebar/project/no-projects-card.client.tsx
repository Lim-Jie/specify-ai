"use client";

import { SidebarGroup } from "@workspace/ui/components/sidebar";
import { CreateProjectDialog } from "./create-project-dialog.client";

export function NoProjectsCard() {
  return (
    <SidebarGroup>
      <div className="flex flex-col gap-4 rounded-lg border border-sidebar-border p-4">
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold text-sidebar-foreground">
            No projects yet
          </p>
          <p className="text-sm text-muted-foreground">
            Create your first project to start collecting feedback.
          </p>
        </div>
        <CreateProjectDialog />
      </div>
    </SidebarGroup>
  );
}
