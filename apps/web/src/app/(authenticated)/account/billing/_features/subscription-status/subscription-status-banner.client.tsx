"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { SubscriptionStatus } from "@/app/_domains/subscription";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

export const SubscriptionStatusBanner = () => {
  const trpc = useTRPC();

  const getSubscriptionStatusQuery = useQuery(
    trpc.authenticated.account.billing.subscription.getStatus.queryOptions(),
  );

  const formatDate = (date: string | Date) => {
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return matchQueryStatus(getSubscriptionStatusQuery, {
    Loading: <></>,
    Errored: <></>,
    Success: ({ data: subscription }) => {
      if (!subscription) {
        return <></>;
      }

      if (subscription.cancelAtPeriodEnd) {
        const canceledAt = new Date(subscription.periodEnd ?? "");
        const formattedDate = formatDate(canceledAt);

        return (
          <Alert variant="warning">
            <AlertTitle>Subscription canceled</AlertTitle>
            <AlertDescription>
              <p>
                Your subscription will end on <strong>{formattedDate}</strong>.
                You will lose access to premium features after this date.
              </p>
            </AlertDescription>
          </Alert>
        );
      }

      if (subscription.status === SubscriptionStatus.Trialing) {
        const trialEnd = new Date(subscription.trialEnd ?? "");
        const formattedDate = formatDate(trialEnd);

        return (
          <Alert variant="info">
            <AlertTitle>Free trial</AlertTitle>
            <AlertDescription>
              <p>
                Your free trial ends on <strong>{formattedDate}</strong>. Your
                subscription will automatically renew on this date.
              </p>
            </AlertDescription>
          </Alert>
        );
      }

      return <></>;
    },
  });
};
