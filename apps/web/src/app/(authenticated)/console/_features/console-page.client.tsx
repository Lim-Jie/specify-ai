"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { BillingPeriodSelect } from "@/app/_domains/voice/usage/billing-period-select.client";
import { useBillingPeriod } from "@/app/_domains/voice/usage/use-billing-period";
import { useUsageSettings } from "@/app/_domains/voice/usage/use-usage-settings";
import { useActiveOrganization } from "@/lib/auth";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import type { GetUsageSettingsOutput } from "../_services/get-usage-settings";
import { AnthropicApiKeyCard } from "./anthropic-api-key/anthropic-api-key-card.client";
import { BillingSettingsDialog } from "./billing-settings/billing-settings-dialog.client";
import { ClaudeSignInCard } from "./claude-sign-in/claude-sign-in-card.client";
import { ConsoleError } from "./console-error";
import { ConsoleSkeleton } from "./console-skeleton";
import { ConsoleUsage } from "./console-usage.client";
import { UsageLimitsCard } from "./usage-limits/usage-limits-card.client";

type ConsolePageProps = {
  /** Whether the voice assistant may fall back on a Claude Code sign-in. */
  showsClaudeSignIn: boolean;
};

export function ConsolePage({ showsClaudeSignIn }: ConsolePageProps) {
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
              showsClaudeSignIn={showsClaudeSignIn}
            />
          ) : (
            <ConsoleSkeleton />
          ),
      })}
    </DashboardPageContent>
  );
}

type ConsoleProps = ConsolePageProps & {
  organizationId: string;
  settings: GetUsageSettingsOutput;
};

function Console({
  organizationId,
  settings,
  showsClaudeSignIn,
}: ConsoleProps) {
  const { periods, period, setPeriod } = useBillingPeriod(settings);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BillingPeriodSelect
          periods={periods}
          value={period}
          onChange={setPeriod}
        />
        {settings.canUpdate && (
          <BillingSettingsDialog
            organizationId={organizationId}
            billingStartsAt={settings.billingStartsAt ?? period.from}
          />
        )}
      </div>
      <ConsoleUsage organizationId={organizationId} period={period} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <UsageLimitsCard organizationId={organizationId} />
        <div className="flex flex-col gap-6">
          <AnthropicApiKeyCard organizationId={organizationId} />
          {showsClaudeSignIn && (
            <ClaudeSignInCard organizationId={organizationId} />
          )}
        </div>
      </div>
    </div>
  );
}
