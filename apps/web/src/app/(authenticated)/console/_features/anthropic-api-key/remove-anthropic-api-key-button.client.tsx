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

type RemoveAnthropicApiKeyButtonProps = {
  organizationId: string;
};

export function RemoveAnthropicApiKeyButton({
  organizationId,
}: RemoveAnthropicApiKeyButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const deleteKey = useMutation(
    trpc.authenticated.console.deleteAnthropicApiKey.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.console.getAnthropicApiKey.queryKey({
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
        <Button variant="outline" size="sm" disabled={deleteKey.isPending}>
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove the API key?</AlertDialogTitle>
          <AlertDialogDescription>
            The voice assistant stops answering on this organization&apos;s
            projects. The key itself stays valid: revoke it in the Claude
            Console if you no longer need it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteKey.mutate({ organizationId })}
          >
            Remove key
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
