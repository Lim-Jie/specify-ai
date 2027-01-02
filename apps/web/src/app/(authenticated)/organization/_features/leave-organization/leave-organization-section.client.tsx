"use client";

import { SettingsActionRow } from "@/app/(authenticated)/_components/settings-section";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation } from "@tanstack/react-query";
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
import * as React from "react";
import { toast } from "sonner";
import { useOpenRemainingOrganization } from "../use-open-remaining-organization";

export function LeaveOrganizationSection() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();
  const openRemainingOrganization = useOpenRemainingOrganization();
  const [open, setOpen] = React.useState(false);

  const leaveOrganization = useMutation(
    trpc.authenticated.organization.leave.mutationOptions({
      onSuccess: async () => {
        toast.success("You have left the organization.");
        setOpen(false);
        await openRemainingOrganization();
      },
      onError: (error) => {
        toast.error(error.message || "Error leaving the organization.");
      },
    }),
  );

  return (
    <SettingsActionRow
      action={
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
            >
              Leave organization
            </Button>
          </AlertDialogTrigger>

          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave organization?</AlertDialogTitle>
              <AlertDialogDescription>
                You are about to leave the organization{" "}
                <strong>{activeOrg?.name}</strong>. You will no longer have
                access to its resources.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={leaveOrganization.isPending}>
                Cancel
              </AlertDialogCancel>
              <Button
                variant="destructive"
                disabled={leaveOrganization.isPending}
                onClick={() => {
                  if (!activeOrg) return;
                  leaveOrganization.mutate({
                    organizationId: activeOrg.id,
                  });
                }}
              >
                {leaveOrganization.isPending ? "Leaving..." : "Confirm leave"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      }
    >
      By leaving the organization, you will lose access to all its resources and
      data.
    </SettingsActionRow>
  );
}
