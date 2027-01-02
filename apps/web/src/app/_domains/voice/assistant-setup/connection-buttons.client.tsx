"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation } from "@tanstack/react-query";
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
import {
  type AiConnectionRef,
  describeConnectionRef,
} from "../_helpers/ai-connection-ref";
import { describeAfterRemoval } from "../_helpers/describe-assistant-setup";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import { useRefreshAssistantSetup } from "./use-assistant-setup";

type UseConnectionButtonProps = {
  organizationId: string;
  connection: AiConnectionRef;
};

/** Puts a connection in use, in place of the one that is. */
export function UseConnectionButton({
  organizationId,
  connection,
}: UseConnectionButtonProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();
  const select = useMutation(
    trpc.authenticated.integrations.assistant.selectConnection.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(
          `The voice assistant runs on ${describeConnectionRef(connection)}.`,
        );
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={select.isPending}
      onClick={() => select.mutate({ organizationId, ...connection })}
      aria-label={`Use ${describeConnectionRef(connection)}`}
    >
      Use
    </Button>
  );
}

type RemoveConnectionButtonProps = AssistantSetupProps & {
  connection: AiConnectionRef;
  /** What is left of it elsewhere, in a sentence. */
  leaves: string;
};

export function RemoveConnectionButton({
  organization,
  setup,
  connection,
  leaves,
}: RemoveConnectionButtonProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();
  const name = describeConnectionRef(connection);
  const disconnect = useMutation(
    trpc.authenticated.integrations.assistant.disconnect.mutationOptions({
      onSuccess: async ({ isSessionEnded }) => {
        await refresh();
        if (isSessionEnded) {
          toast.success("Connection removed.");
        } else {
          toast.warning(
            "Removed here, but OpenAI did not confirm the end of the session. Disconnect Specify in ChatGPT's settings as well.",
          );
        }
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
          disabled={disconnect.isPending}
          aria-label={`Remove ${name}`}
        >
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This applies to every project in {organization.name}.{" "}
            {describeAfterRemoval(setup, connection)} {leaves}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              disconnect.mutate({
                organizationId: organization.id,
                ...connection,
              })
            }
          >
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
