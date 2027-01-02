"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { SubscriptionStatus } from "@/app/_domains/subscription";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";

type BillingDetailsCardProps = {
  planName: string;
  stripeSubscriptionId?: string;
  subscriptionStatus?: string;
};

export function BillingDetailsCard({
  planName,
  stripeSubscriptionId,
  subscriptionStatus,
}: BillingDetailsCardProps) {
  const trpc = useTRPC();

  const getStripePricesQuery = useQuery(
    trpc.subscription.getPlansPrices.queryOptions({
      planNames: [planName],
    }),
  );

  const getStripeSubscriptionQuery = useQuery(
    trpc.subscription.getStripeSubscription.queryOptions(undefined, {
      enabled: !!stripeSubscriptionId,
    }),
  );

  return matchQueryStatus(getStripePricesQuery, {
    Loading: (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
      </div>
    ),
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          An error occurred while loading the price.
        </AlertDescription>
      </Alert>
    ),
    Empty: <p className="text-base text-muted-foreground">Unavailable</p>,
    dataKey: planName,
    Success: ({ data }) => {
      const priceData = data[planName];
      // The annual price identifier is server configuration, so the billing
      // period is told from the prices this read returns.
      const currentPriceId = getStripeSubscriptionQuery.data?.currentPriceId;
      const billingPeriod =
        currentPriceId && priceData?.annual?.id === currentPriceId
          ? "annual"
          : "monthly";
      const price =
        billingPeriod === "annual" ? priceData?.annual : priceData?.monthly;

      if (!price) {
        return <p className="text-base text-muted-foreground">Unavailable</p>;
      }

      // Calculate price in euros (Stripe stores in cents)
      const priceValue = (price.unit_amount ?? 0) / 100;
      const priceHT = priceValue.toFixed(2);
      const priceTTC = (priceValue * 1.2).toFixed(2);
      const billingLabel =
        billingPeriod === "annual" ? "Annual price" : "Monthly price";

      const currency = price.currency.toUpperCase();
      const isTrialing = subscriptionStatus === SubscriptionStatus.Trialing;

      return (
        <dl className="flex flex-col gap-2 text-base">
          <PriceLine label={billingLabel} amount={`${priceHT} ${currency}`} />
          <PriceLine
            label="VAT (20%)"
            amount={`${(priceValue * 0.2).toFixed(2)} ${currency}`}
          />
          {isTrialing && (
            <PriceLine label="Free trial" amount={`-${priceTTC} ${currency}`} />
          )}
          <PriceLine
            label="Total incl. tax"
            amount={isTrialing ? `0 ${currency}` : `${priceTTC} ${currency}`}
            isTotal
          />
        </dl>
      );
    },
  });
}

type PriceLineProps = {
  label: string;
  amount: string;
  isTotal?: boolean;
};

function PriceLine({ label, amount, isTotal = false }: PriceLineProps) {
  return (
    <div
      className={cn(
        "flex justify-between gap-4",
        isTotal && "mt-1 border-t pt-3 font-semibold",
      )}
    >
      <dt className={cn(!isTotal && "text-muted-foreground")}>{label}</dt>
      <dd className="tabular-nums">{amount}</dd>
    </div>
  );
}
