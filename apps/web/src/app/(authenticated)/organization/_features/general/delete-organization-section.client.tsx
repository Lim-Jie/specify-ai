"use client";

import {
  SettingsActionRow,
  SettingsCard,
} from "@/app/(authenticated)/_components/settings-section";
import type { GetOrganizationDetailsOutput } from "@/app/(authenticated)/organization/_services/get-organization-details";
import { organization, useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import * as React from "react";
import { toast } from "sonner";
import { useOpenRemainingOrganization } from "../use-open-remaining-organization";

export function DeleteOrganizationSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const organizationQuery = useQuery(
    trpc.authenticated.organization.get.queryOptions(
      { organizationId: activeOrg?.id ?? "" },
      { enabled: !!activeOrg?.id },
    ),
  );

  return matchQueryStatus(organizationQuery, {
    Loading: <Skeleton className="h-20 w-full rounded-xl" />,
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the organization</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    // The read waits for the active Organization, so it is idle rather than
    // loading until that session query resolves.
    Empty: <Skeleton className="h-20 w-full rounded-xl" />,
    Success: ({ data }) => <DeleteOrganizationCard organization={data} />,
  });
}

type DeleteOrganizationCardProps = {
  organization: GetOrganizationDetailsOutput;
};

function DeleteOrganizationCard({
  organization: currentOrganization,
}: DeleteOrganizationCardProps) {
  const openRemainingOrganization = useOpenRemainingOrganization();
  const [open, setOpen] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);

  const isDefault = currentOrganization.isDefault;

  const handleDelete = async () => {
    setIsPending(true);
    try {
      const result = await organization.delete({
        organizationId: currentOrganization.id,
      });

      if (result.error) {
        // An empty message falls back too, so the toast is never blank.
        const { message } = result.error;
        toast.error(
          message === undefined || message === ""
            ? "Error deleting organization."
            : message,
        );
        return;
      }

      toast.success("Organization deleted successfully.");
      setOpen(false);
      await openRemainingOrganization();
    } catch {
      toast.error("An unexpected error occurred.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <SettingsCard>
      <SettingsActionRow
        action={
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive"
                disabled={isDefault}
              >
                Delete organization
              </Button>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete organization?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action is irreversible. All data for the organization{" "}
                  <strong>{currentOrganization.name}</strong> will be
                  permanently deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>
                <AlertDialogCancel disabled={isPending}>
                  Cancel
                </AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={isPending}
                  onClick={handleDelete}
                >
                  {isPending ? "Deleting..." : "Confirm deletion"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      >
        {isDefault
          ? "The default organization cannot be deleted."
          : "Deletes the organization and all its data. This cannot be undone."}
      </SettingsActionRow>
    </SettingsCard>
  );
}
