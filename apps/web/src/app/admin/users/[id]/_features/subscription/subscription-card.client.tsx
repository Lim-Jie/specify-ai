"use client";

import { getSubscriptionStatusLabel } from "@/app/_domains/subscription/_helpers/get-subscription-status-label";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@workspace/ui/components/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { format } from "date-fns";
import { FactList } from "../fact-list";
import { SubscriptionCardLoading } from "./subscription-card-loading.server";
import { SubscriptionCreateDialog } from "./subscription-create-dialog.client";
import { SubscriptionEditDialog } from "./subscription-edit-dialog.client";

type SubscriptionCardProps = {
  userId: string;
};

export function SubscriptionCard({ userId }: SubscriptionCardProps) {
  const trpc = useTRPC();
  const subscriptionQuery = useQuery(
    trpc.admin.users.subscription.get.queryOptions(
      { userId },
      {
        enabled: !!userId,
      },
    ),
  );

  return matchQueryStatus(subscriptionQuery, {
    Loading: <SubscriptionCardLoading />,
    Errored: (error) => (
      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-base text-destructive">{getErrorMessage(error)}</p>
        </CardContent>
      </Card>
    ),
    // The service returns null for a free account, so this is the "no
    // subscription" state rather than a failure.
    Empty: (
      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-base text-muted-foreground">
            No active subscription.
          </p>
          <SubscriptionCreateDialog userId={userId} />
        </CardContent>
      </Card>
    ),
    Success: ({ data: subscription }) => (
      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
        </CardHeader>
        <FactList
          facts={[
            {
              label: "Plan",
              value: <span className="capitalize">{subscription.plan}</span>,
            },
            {
              label: "Status",
              value: (
                <Badge
                  variant={
                    subscription.status === "active" ? "success" : "secondary"
                  }
                >
                  {subscription.status &&
                    getSubscriptionStatusLabel(subscription.status)}
                </Badge>
              ),
            },
            ...(subscription.periodEnd
              ? [
                  {
                    label: "Until",
                    value: format(new Date(subscription.periodEnd), "PPP"),
                  },
                ]
              : []),
          ]}
        />
        <CardFooter className="justify-end">
          <SubscriptionEditDialog userId={userId} subscription={subscription} />
        </CardFooter>
      </Card>
    ),
  });
}
