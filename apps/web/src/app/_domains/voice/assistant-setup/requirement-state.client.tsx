"use client";

import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { CircleCheck, CircleDashed } from "lucide-react";
import {
  describeAiState,
  describeSpeechState,
} from "../_helpers/describe-assistant-setup";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import { useAssistantSetup } from "./use-assistant-setup";
import { useAiReadiness } from "./use-grok-status";

type RequirementStateProps = {
  need: "ai" | "speech";
};

/** Whether one of the two things that the assistant needs is there. */
export function RequirementState({ need }: RequirementStateProps) {
  const { organization, setupQuery } = useAssistantSetup();
  const skeleton = <Skeleton className="h-5 w-48" />;
  if (!organization) return skeleton;

  return matchQueryStatus(setupQuery, {
    Loading: skeleton,
    // The card beside it says that the same request failed.
    Errored: <></>,
    Empty: skeleton,
    Success: ({ data: setup }) =>
      need === "ai" ? (
        <AiState organization={organization} setup={setup} />
      ) : (
        <RequirementLine
          isMet={setup.isSpeechReady}
          text={describeSpeechState(setup.speech)}
        />
      ),
  });
}

function AiState({ organization, setup }: AssistantSetupProps) {
  const { isChecking, isReady } = useAiReadiness({
    organizationId: organization.id,
    setup,
  });

  return (
    <RequirementLine
      isMet={isReady}
      text={
        isChecking
          ? "Checking your Grok subscription."
          : describeAiState({ ...setup, isAiReady: isReady })
      }
    />
  );
}

type RequirementLineProps = {
  isMet: boolean;
  text: string;
};

function RequirementLine({ isMet, text }: RequirementLineProps) {
  const Icon = isMet ? CircleCheck : CircleDashed;

  return (
    <p className="flex items-start gap-2 text-sm" role="status">
      <Icon
        aria-hidden
        className={
          isMet
            ? "mt-0.5 size-4 shrink-0 text-success"
            : "mt-0.5 size-4 shrink-0 text-muted-foreground"
        }
      />
      {text}
    </p>
  );
}
