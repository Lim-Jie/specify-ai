"use client";

import { canManageBilling } from "@/app/_domains/organization";
import { useActiveMemberRole } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { SubscriptionStatus } from "@/app/_domains/subscription";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { toast } from "sonner";

export function ManageSubscriptionButton() {
  const trpc = useTRPC();
  const { data: memberRole } = useActiveMemberRole();
  const { data: subscription } = useQuery(
    trpc.authenticated.account.billing.subscription.get.queryOptions(),
  );

  const createBillingPortalMutation = useMutation(
    trpc.authenticated.account.billing.portal.create.mutationOptions({
      onSuccess: async (data) => {
        // Redirect to billing portal
        if (data.url) {
          window.location.assign(data.url);
        }
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  async function handleClick() {
    createBillingPortalMutation.mutate();
  }

  const isSubscribed =
    subscription?.status === SubscriptionStatus.Active ||
    subscription?.status === SubscriptionStatus.Trialing;

  if (!isSubscribed || !canManageBilling(memberRole?.role ?? "")) {
    return null;
  }

  return (
    <Button
      onClick={handleClick}
      disabled={createBillingPortalMutation.isPending}
    >
      {createBillingPortalMutation.isPending
        ? "Loading..."
        : "Manage subscription"}
    </Button>
  );
}
