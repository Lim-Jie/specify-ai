"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { TicketsList } from "./tickets-list.client";
import { TicketsSkeleton, TicketsToolbarSkeleton } from "./tickets-skeleton";

export function TicketsPage() {
  return (
    <DashboardPageContent title="Tickets" breadcrumbs={[{ label: "Tickets" }]}>
      <ActiveProjectContent
        loading={
          <div className="flex flex-col gap-4">
            <TicketsToolbarSkeleton />
            <TicketsSkeleton />
          </div>
        }
        emptyDescription="Choose a project from the sidebar to see its tickets."
      >
        {/* Keyed, so another Project never starts from the rows of this one. */}
        {({ id }) => <TicketsList key={id} projectId={id} />}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}
