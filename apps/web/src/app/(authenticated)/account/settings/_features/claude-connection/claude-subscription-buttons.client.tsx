"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { toast } from "sonner";

function useUpdateClaudeSubscription(organizationId: string) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.authenticated.account.claudeConnection.updateSubscription.mutationOptions(
      {
        onSuccess: async ({ isEnabled }) => {
          await queryClient.invalidateQueries({
            queryKey: trpc.authenticated.account.claudeConnection.get.queryKey({
              organizationId,
            }),
          });
          toast.success(
            isEnabled
              ? "Claude subscription in use."
              : "Claude subscription removed.",
          );
        },
        onError: (error) => {
          toast.error(error.message);
        },
      },
    ),
  );
}

type RemoveClaudeSubscriptionButtonProps = {
  organizationId: string;
  organizationName: string;
};

export function RemoveClaudeSubscriptionButton({
  organizationId,
  organizationName,
}: RemoveClaudeSubscriptionButtonProps) {
  const update = useUpdateClaudeSubscription(organizationId);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" disabled={update.isPending}>
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Claude subscription?</AlertDialogTitle>
          <AlertDialogDescription>
            Projects in {organizationName} stop using the Claude subscription of
            this computer. Claude Code stays signed in, and you can use the
            subscription again at any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => update.mutate({ organizationId, isEnabled: false })}
          >
            Remove subscription
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type UseClaudeSubscriptionButtonProps = {
  organizationId: string;
};

export function UseClaudeSubscriptionButton({
  organizationId,
}: UseClaudeSubscriptionButtonProps) {
  const update = useUpdateClaudeSubscription(organizationId);

  return (
    <Button
      variant="link"
      size="sm"
      className="w-fit px-0"
      disabled={update.isPending}
      onClick={() => update.mutate({ organizationId, isEnabled: true })}
    >
      Use the Claude subscription of this computer
    </Button>
  );
}
