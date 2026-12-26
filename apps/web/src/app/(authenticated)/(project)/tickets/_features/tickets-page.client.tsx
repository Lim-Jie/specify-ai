"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { FolderOpen } from "lucide-react";
import { TicketsList } from "./tickets-list.client";
import { TicketsSkeleton } from "./tickets-skeleton";

export function TicketsPage() {
  const { activeProject, isPending } = useActiveProject();

  if (isPending) return <TicketsSkeleton />;

  if (!activeProject) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderOpen />
          </EmptyMedia>
          <EmptyTitle>Select a project</EmptyTitle>
          <EmptyDescription>
            Choose a project from the sidebar to see its tickets.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <DashboardPageContent breadcrumbs={[{ label: "Tickets" }]}>
      {/* Keyed, so another Project never starts from the rows of this one. */}
      <TicketsList key={activeProject.id} projectId={activeProject.id} />
    </DashboardPageContent>
  );
}
