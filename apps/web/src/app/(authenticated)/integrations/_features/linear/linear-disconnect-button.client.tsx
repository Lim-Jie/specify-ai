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

type LinearDisconnectButtonProps = {
  /** An API key stays valid at Linear until its owner deletes it there. */
  connectedWithApiKey: boolean;
};

export function LinearDisconnectButton({
  connectedWithApiKey,
}: LinearDisconnectButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.linear.disconnect.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(
          trpc.authenticated.integrations.linear.pathFilter(),
        );
        toast.success(
          connectedWithApiKey
            ? "Linear disconnected. Delete the API key in Linear if nothing else uses it."
            : "Linear disconnected.",
        );
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
        >
          Disconnect
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect Linear?</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove the connection and unlink all teams from your
            projects. Existing Linear issues will not be deleted.
            {connectedWithApiKey &&
              " The API key is removed from this server, but stays valid until it is deleted in Linear, under Security & access."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => disconnectMutation.mutate()}
          >
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
