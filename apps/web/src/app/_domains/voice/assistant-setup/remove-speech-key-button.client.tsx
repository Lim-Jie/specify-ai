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
import type { SpeechProvider } from "@workspace/voice-protocol";
import { toast } from "sonner";
import { SPEECH_PROVIDER_FACTS } from "../_helpers/ai-providers";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import { useRefreshAssistantSetup } from "./use-assistant-setup";

type RemoveSpeechKeyButtonProps = {
  organization: { id: string; name: string };
  provider: SpeechProvider;
  /** What the voice server listens with once the key is gone. */
  server: GetAssistantSetupOutput["speech"]["server"];
};

export function RemoveSpeechKeyButton({
  organization,
  provider,
  server,
}: RemoveSpeechKeyButtonProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();
  const { name } = SPEECH_PROVIDER_FACTS[provider];
  const deleteKey = useMutation(
    trpc.authenticated.integrations.assistant.deleteSpeechKey.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Speech-to-text key removed.");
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
          disabled={deleteKey.isPending}
          aria-label="Remove the speech-to-text key"
        >
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove your {name} key?</AlertDialogTitle>
          <AlertDialogDescription>
            This applies to every project in {organization.name}.{" "}
            {server === null
              ? "People can still type to the voice assistant, but not talk, until you add another key."
              : "The voice assistant switches to what the voice server listens with."}{" "}
            The key stays valid until you revoke it at {name}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              deleteKey.mutate({ organizationId: organization.id })
            }
          >
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
