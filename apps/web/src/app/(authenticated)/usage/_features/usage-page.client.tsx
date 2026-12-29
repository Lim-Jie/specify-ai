"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import type { BillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import { ChatGptPlanNote } from "@/app/_domains/voice/assistant-setup/chatgpt-plan-note";
import { useAssistantSetup } from "@/app/_domains/voice/assistant-setup/use-assistant-setup";
import { BillingPeriodSelect } from "@/app/_domains/voice/usage/billing-period-select.client";
import { useBillingPeriod } from "@/app/_domains/voice/usage/use-billing-period";
import { useUsageSettings } from "@/app/_domains/voice/usage/use-usage-settings";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import type { GetUsageLimitsOutput } from "../_services/get-usage-limits";
import type { GetUsageSettingsOutput } from "../_services/get-usage-settings";
import { BillingSettingsDialog } from "./billing-settings/billing-settings-dialog.client";
import { ProjectUsageSection } from "./project-usage/project-usage-section.client";
import { UsageError } from "./usage-error";
import { UsageHeading } from "./usage-heading";
import { LimitReachedAlert } from "./usage-limits/limit-reached-alert";
import { UsageLimitsDialog } from "./usage-limits/usage-limits-dialog.client";
import { UsageOverview } from "./usage-overview.client";
import { UsageSkeleton } from "./usage-skeleton";

/**
 * The AI usage of the active Project, then that of its whole Organization for a
 * billing month, with the limits.
 */
export function UsagePage() {
  const { data: organization } = useActiveOrganization();
  const settingsQuery = useUsageSettings();

  return (
    <DashboardPageContent breadcrumbs={[{ label: "Usage" }]}>
      <div className="flex flex-col gap-10">
        <ProjectUsageSection />
        <section
          aria-label="Organization usage"
          className="flex flex-col gap-6 border-t pt-8"
        >
          <UsageHeading
            name={organization?.name}
            description="All projects in the organization."
          />
          {matchQueryStatus(settingsQuery, {
            Loading: <UsageSkeleton />,
            Errored: (error) => <UsageError error={error} />,
            Empty: <UsageSkeleton />,
            Success: ({ data: settings }) =>
              organization ? (
                <Usage
                  // Another Organization has billing months of its own.
                  key={organization.id}
                  organizationId={organization.id}
                  settings={settings}
                />
              ) : (
                <UsageSkeleton />
              ),
          })}
        </section>
      </div>
    </DashboardPageContent>
  );
}

type UsageProps = {
  organizationId: string;
  settings: GetUsageSettingsOutput;
};

function Usage({ organizationId, settings }: UsageProps) {
  const trpc = useTRPC();
  const limitsQuery = useQuery(
    trpc.authenticated.usage.getLimits.queryOptions({ organizationId }),
  );

  const common = { organizationId, settings };
  // The usage still shows when the limits fail to load.
  return matchQueryStatus(limitsQuery, {
    Loading: <UsageSkeleton />,
    Errored: (error) => (
      <UsageBody {...common} limits={null} limitsError={error} />
    ),
    Empty: <UsageBody {...common} limits={null} />,
    Success: ({ data: limits }) => <UsageBody {...common} limits={limits} />,
  });
}

type UsageBodyProps = UsageProps & {
  limits: GetUsageLimitsOutput | null;
  limitsError?: unknown;
};

function UsageBody({
  organizationId,
  settings,
  limits,
  limitsError,
}: UsageBodyProps) {
  const { periods, period, setPeriod } = useBillingPeriod(settings);
  const isCurrentMonth = isSamePeriod(period, periods[0]);
  // The note adds to the figures, so the page neither waits for it nor fails with it.
  const { setupQuery } = useAssistantSetup();
  const inUse = setupQuery.data?.inUse;
  const isOnChatGptPlan =
    inUse?.kind === "subscription" && inUse.provider === "openai";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BillingPeriodSelect
          periods={periods}
          value={period}
          onChange={setPeriod}
        />
        <div className="flex flex-wrap gap-2">
          {limits?.canUpdate && (
            <UsageLimitsDialog
              organizationId={organizationId}
              limits={limits.limits}
            />
          )}
          {settings.canUpdate && (
            <BillingSettingsDialog
              organizationId={organizationId}
              billingStartsAt={settings.billingStartsAt ?? period.from}
            />
          )}
        </div>
      </div>
      {limitsError !== undefined && (
        <Alert variant="destructive">
          <AlertTitle>Failed to load the monthly limits</AlertTitle>
          <AlertDescription>{getErrorMessage(limitsError)}</AlertDescription>
        </Alert>
      )}
      {/* It describes now, whichever month is picked. */}
      {limits?.month?.isReached && (
        <LimitReachedAlert
          resumesAt={limits.month.period.to}
          canUpdate={limits.canUpdate}
        />
      )}
      {isCurrentMonth && isOnChatGptPlan && <ChatGptPlanNote />}
      <UsageOverview
        organizationId={organizationId}
        period={period}
        isCurrentMonth={isCurrentMonth}
        // Limits cap the current billing month only.
        limits={isCurrentMonth ? limits : null}
      />
    </div>
  );
}

function isSamePeriod(a: BillingPeriod, b: BillingPeriod) {
  return a.from.getTime() === b.from.getTime();
}
