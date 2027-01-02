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

const TRELLO_ACCOUNT_URL = "https://trello.com/u/my/account";

type DisconnectTrelloButtonProps = {
  usesApiKey: boolean;
};

export function DisconnectTrelloButton({
  usesApiKey,
}: DisconnectTrelloButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const disconnectMutation = useMutation(
    trpc.authenticated.integrations.trello.disconnect.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey:
            trpc.authenticated.integrations.trello.getInstallation.queryKey(),
        });
        toast.success("Trello disconnected.");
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
          <AlertDialogTitle>Disconnect Trello?</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove the connection and unlink all projects from their
            Trello boards. Existing Trello cards will not be deleted.
          </AlertDialogDescription>
          {usesApiKey ? (
            <AlertDialogDescription>
              The token stays valid in Trello. To revoke it, open your{" "}
              <a
                href={TRELLO_ACCOUNT_URL}
                target="_blank"
                rel="noreferrer"
                className="text-foreground underline underline-offset-4"
              >
                Trello account settings
              </a>
              , find Specify under Applications, and select Revoke.
            </AlertDialogDescription>
          ) : null}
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
