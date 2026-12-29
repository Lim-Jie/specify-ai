"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { formatBillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import { useBillingPeriod } from "@/app/_domains/voice/usage/use-billing-period";
import { useUsageSettings } from "@/app/_domains/voice/usage/use-usage-settings";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { CreateProjectDialog } from "@/app/(authenticated)/_features/sidebar/project/create-project-dialog.client";
import { Button } from "@workspace/ui/components/button";
import { Plus } from "lucide-react";
import { AssistantStatus } from "./assistant-status.client";
import { ConsoleError } from "./console-error";
import { ConsoleSkeleton, ProjectsSkeleton } from "./console-skeleton";
import { NoProjects } from "./no-projects";
import { ProjectCards } from "./project-cards.client";

/** Every Project of the active Organization, at a glance. */
export function ConsolePage() {
  const { data: organization } = useActiveOrganization();
  const settingsQuery = useUsageSettings();

  return (
    <DashboardPageContent breadcrumbs={[{ label: "Console" }]}>
      {matchQueryStatus(settingsQuery, {
        Loading: <ConsoleSkeleton />,
        Errored: (error) => <ConsoleError error={error} />,
        Empty: <ConsoleSkeleton />,
        Success: ({ data: settings }) =>
          organization ? (
            <Console
              // Another Organization has billing months of its own.
              key={organization.id}
              organizationId={organization.id}
              settings={settings}
            />
          ) : (
            <ConsoleSkeleton />
          ),
      })}
    </DashboardPageContent>
  );
}

type ConsoleProps = {
  organizationId: string;
  settings: Parameters<typeof useBillingPeriod>[0];
};

function Console({ organizationId, settings }: ConsoleProps) {
  const trpc = useTRPC();
  // Tokens and cost cover the current billing month, as on the Usage page.
  const { periods } = useBillingPeriod(settings);
  const month = periods[0];
  const projectsQuery = useQuery(
    trpc.authenticated.console.listProjects.queryOptions({
      organizationId,
      from: month.from,
      to: month.to,
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <AssistantStatus organizationId={organizationId} />
      {matchQueryStatus(projectsQuery, {
        Loading: <ProjectsSkeleton />,
        Errored: (error) => <ConsoleError error={error} />,
        Empty: <NoProjects />,
        Success: ({ data: projects }) =>
          projects.length === 0 ? (
            <NoProjects />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-medium">
                    Projects{" "}
                    <span className="text-muted-foreground tabular-nums">
                      {projects.length}
                    </span>
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tokens and cost for {formatBillingPeriod(month)}.
                  </p>
                </div>
                <CreateProjectDialog>
                  <Button size="sm" variant="outline">
                    <Plus />
                    New project
                  </Button>
                </CreateProjectDialog>
              </div>
              <ProjectCards projects={projects} />
            </div>
          ),
      })}
    </div>
  );
}
