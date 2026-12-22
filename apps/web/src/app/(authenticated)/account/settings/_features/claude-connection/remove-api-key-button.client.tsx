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

type RemoveApiKeyButtonProps = {
  organizationId: string;
  organizationName: string;
};

export function RemoveApiKeyButton({
  organizationId,
  organizationName,
}: RemoveApiKeyButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const deleteKey = useMutation(
    trpc.authenticated.account.claudeConnection.deleteApiKey.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.account.claudeConnection.get.queryKey({
            organizationId,
          }),
        });
        toast.success("API key removed.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" disabled={deleteKey.isPending}>
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Claude API key?</AlertDialogTitle>
          <AlertDialogDescription>
            Projects in {organizationName} stop using this key. It stays valid
            until you revoke it in the Claude Console.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => deleteKey.mutate({ organizationId })}
          >
            Remove key
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
