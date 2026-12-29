"use client";

import { AiKeysCard } from "@/app/_domains/voice/assistant-setup/ai-keys-card.client";
import { RequiredMark } from "@/app/_domains/voice/assistant-setup/required-mark";
import { RequirementState } from "@/app/_domains/voice/assistant-setup/requirement-state.client";
import { SpeechKeyCard } from "@/app/_domains/voice/assistant-setup/speech-key-card.client";
import { SubscriptionsCard } from "@/app/_domains/voice/assistant-setup/subscriptions-card.client";
import { useAssistantSetup } from "@/app/_domains/voice/assistant-setup/use-assistant-setup";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Separator } from "@workspace/ui/components/separator";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

/**
 * Asks a new owner or admin, once after onboarding, for what the voice assistant
 * cannot work without. It holds the cards of the Integrations page, so what is
 * entered here is saved there.
 */
export function AssistantSetupDialog() {
  const trpc = useTRPC();
  const { setupQuery } = useAssistantSetup();
  const [isClosed, setIsClosed] = useState(false);
  const complete = useMutation(
    trpc.authenticated.integrations.assistant.completeSetup.mutationOptions({
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  // Until it is known, and for an Organization where they cannot change it,
  // nothing stands in the way of the dashboard.
  const setup = setupQuery.data;
  if (!setup?.canUpdate) return null;

  const isReady = setup.isAiReady && setup.isSpeechReady;
  const close = () => {
    setIsClosed(true);
    complete.mutate();
  };

  return (
    <Dialog open={!isClosed}>
      <DialogContent
        showCloseButton={false}
        // It does not come back, so only its own buttons close it.
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        // At the top on a phone, where a keyboard covers the lower half.
        className="top-4 flex max-h-[calc(100dvh-2rem)] translate-y-0 flex-col gap-0 p-0 sm:top-[50%] sm:max-w-xl sm:translate-y-[-50%]"
      >
        <DialogHeader className="border-b p-6 text-left">
          <DialogTitle>Set up the voice assistant</DialogTitle>
          <DialogDescription>
            It needs two things before it can answer. Both are saved on the
            Integrations page, where you can change them at any time.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-8 overflow-y-auto overscroll-contain p-6">
          <SetupStep
            title="AI provider"
            description="Sign in with a subscription, or add an API key. One of them is enough."
            state={<RequirementState need="ai" />}
          >
            <SubscriptionsCard />
            <Separator />
            <AiKeysCard />
          </SetupStep>
          <Separator />
          <SetupStep
            title="Speech to text"
            description="Turns what people say into text for the assistant."
            state={<RequirementState need="speech" />}
          >
            <SpeechKeyCard />
          </SetupStep>
        </div>
        <DialogFooter className="flex-row justify-between border-t p-4 sm:justify-between">
          <Button variant="ghost" onClick={close}>
            Set up later
          </Button>
          <Button onClick={close} disabled={!isReady}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type SetupStepProps = {
  title: string;
  description: string;
  state: ReactNode;
  children: ReactNode;
};

function SetupStep({ title, description, state, children }: SetupStepProps) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">
          {title} <RequiredMark />
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
        {state}
      </div>
      {children}
    </section>
  );
}
