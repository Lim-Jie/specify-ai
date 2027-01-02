"use client";

import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import { UpgradeSubscriptionDialog } from "@/app/_domains/subscription/upgrade-subscription/upgrade-subscription-dialog.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { PLAN_FEATURES } from "@/app/_domains/subscription";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { NarratedRecordingUsage } from "../narrated-recording-usage.client";
import { BillingDetailsCard } from "./billing-details-card.client";

export function CurrentPlanCard() {
  const trpc = useTRPC();

  const getOrganizationSubscriptionQuery = useQuery(
    trpc.authenticated.account.billing.subscription.get.queryOptions(),
  );

  return matchQueryStatus(getOrganizationSubscriptionQuery, {
    Loading: (
      <SettingsSection title="Plan">
        <SettingsSkeleton rows={4} />
      </SettingsSection>
    ),
    Errored: (
      <SettingsSection title="Plan">
        <Alert variant="destructive">
          <AlertDescription>
            An error occurred while loading your plan.
          </AlertDescription>
        </Alert>
      </SettingsSection>
    ),
    Empty: (
      <SettingsSection title="Plan">
        <SettingsCard>
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No active subscription</EmptyTitle>
              <EmptyDescription>
                You don&apos;t have an active subscription at the moment.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <UpgradeSubscriptionDialog
                trigger={<Button>Choose a plan</Button>}
              />
            </EmptyContent>
          </Empty>
        </SettingsCard>
      </SettingsSection>
    ),
    Success: ({ data: subscription }) => {
      const formatDate = (date: string | Date) =>
        new Date(date).toLocaleDateString("en-US", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });

      const billingPeriodText =
        subscription.periodStart && subscription.periodEnd
          ? `${formatDate(subscription.periodStart)} to ${formatDate(subscription.periodEnd)}`
          : "Unavailable";

      return (
        <SettingsSection title="Plan" action={<UpgradeSubscriptionDialog />}>
          <SettingsCard>
            <div className="flex flex-col gap-3 p-5 md:px-6">
              <h3 className="text-lg font-semibold capitalize">
                {subscription.plan}
              </h3>
              {subscription.plan in PLAN_FEATURES && (
                <ul className="grid gap-x-10 gap-y-2 text-base text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
                  {PLAN_FEATURES[
                    subscription.plan as keyof typeof PLAN_FEATURES
                  ]
                    .filter((feature) => feature.id !== "kylo_features")
                    .map((feature) => (
                      <li key={feature.id}>{feature.label}</li>
                    ))}
                </ul>
              )}
            </div>

            <NarratedRecordingUsage />

            <SettingsRow label="Billing period">
              <div className="flex flex-col gap-1">
                <p className="text-base">{billingPeriodText}</p>
                <p className="text-sm text-muted-foreground">
                  {subscription.cancelAtPeriodEnd
                    ? "Cancels at the end of the billing period."
                    : "Renews automatically."}
                </p>
              </div>
            </SettingsRow>

            <SettingsRow label="Price">
              <BillingDetailsCard
                planName={subscription.plan}
                stripeSubscriptionId={subscription.stripeSubscriptionId}
                subscriptionStatus={subscription.status}
              />
            </SettingsRow>
          </SettingsCard>
        </SettingsSection>
      );
    },
  });
}
