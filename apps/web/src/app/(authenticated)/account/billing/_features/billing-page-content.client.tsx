"use client";

import { SettingsCard } from "@/app/(authenticated)/_components/settings-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { PlanSelection } from "@/app/_domains/subscription/upgrade-subscription/plan-selection.client";
import { usePlanGate } from "@/app/_domains/subscription";
import { NarratedRecordingUsage } from "./narrated-recording-usage.client";
import { CurrentPlanCard } from "./current-plan/current-plan-card.client";
import { ManageSubscriptionButton } from "./manage-subscription/manage-subscription-button.client";
import { PastInvoicesCard } from "./past-invoices/past-invoices-card.client";
import { SubscriptionStatusBanner } from "./subscription-status/subscription-status-banner.client";

export function BillingPageContent() {
  const { isFreePlan } = usePlanGate();

  if (isFreePlan) {
    return (
      <DashboardPageContent
        title="Subscribe"
        description="Select the plan that best fits your needs."
        width="settings"
        breadcrumbs={[{ label: "My Account" }, { label: "Subscribe" }]}
      >
        <div className="flex flex-col gap-8">
          {/* The usage renders nothing when it cannot be read. */}
          <SettingsCard className="empty:hidden">
            <NarratedRecordingUsage />
          </SettingsCard>
          <PlanSelection />
        </div>
      </DashboardPageContent>
    );
  }

  return (
    <DashboardPageContent
      title="Billing"
      actions={<ManageSubscriptionButton />}
      width="settings"
      breadcrumbs={[{ label: "My Account" }, { label: "Billing" }]}
    >
      <div className="flex flex-col gap-12">
        <SubscriptionStatusBanner />
        <CurrentPlanCard />
        <PastInvoicesCard />
      </div>
    </DashboardPageContent>
  );
}
