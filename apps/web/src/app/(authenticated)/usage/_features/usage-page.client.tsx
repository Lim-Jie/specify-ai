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
  const heading = (
    <UsageHeading name={organization?.name} description={DESCRIPTION} />
  );
  const loading = (
    <UsageSkeleton name={organization?.name} description={DESCRIPTION} />
  );

  return (
    <DashboardPageContent title="Usage" breadcrumbs={[{ label: "Usage" }]}>
      <div className="flex flex-col gap-12">
        <ProjectUsageSection />
        <section
          aria-label="Organization usage"
          className="flex flex-col gap-8"
        >
          {matchQueryStatus(settingsQuery, {
            Loading: loading,
            Errored: (error) => (
              <>
                {heading}
                <UsageError error={error} />
              </>
            ),
            Empty: loading,
            Success: ({ data: settings }) =>
              organization ? (
                <Usage
                  // Another Organization has billing months of its own.
                  key={organization.id}
                  organization={organization}
                  settings={settings}
                />
              ) : (
                loading
              ),
          })}
        </section>
      </div>
    </DashboardPageContent>
  );
}

const DESCRIPTION = "All projects in the organization.";

type UsageProps = {
  organization: { id: string; name: string };
  settings: GetUsageSettingsOutput;
};

function Usage({ organization, settings }: UsageProps) {
  const trpc = useTRPC();
  const limitsQuery = useQuery(
    trpc.authenticated.usage.getLimits.queryOptions({
      organizationId: organization.id,
    }),
  );

  const common = { organization, settings };
  // The usage still shows when the limits fail to load.
  return matchQueryStatus(limitsQuery, {
    Loading: (
      <UsageSkeleton name={organization.name} description={DESCRIPTION} />
    ),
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
  organization: { id: organizationId, name },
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
    <>
      <UsageHeading
        name={name}
        description={DESCRIPTION}
        actions={
          <>
            <BillingPeriodSelect
              periods={periods}
              value={period}
              onChange={setPeriod}
            />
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
          </>
        }
      />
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
    </>
  );
}

function isSamePeriod(a: BillingPeriod, b: BillingPeriod) {
  return a.from.getTime() === b.from.getTime();
}
