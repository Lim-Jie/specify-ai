"use client";

import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { CircleCheck, CircleDashed } from "lucide-react";
import {
  describeAiState,
  describeSpeechState,
} from "../_helpers/describe-assistant-setup";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import { useAssistantSetup } from "./use-assistant-setup";

type RequirementStateProps = {
  need: "ai" | "speech";
};

/** Whether one of the two things that the assistant needs is there. */
export function RequirementState({ need }: RequirementStateProps) {
  const { setupQuery } = useAssistantSetup();

  return matchQueryStatus(setupQuery, {
    Loading: <Skeleton className="h-5 w-48" />,
    // The card beside it says that the same request failed.
    Errored: <></>,
    Empty: <Skeleton className="h-5 w-48" />,
    Success: ({ data }) => <RequirementLine {...readNeed(need, data)} />,
  });
}

function readNeed(
  need: RequirementStateProps["need"],
  setup: GetAssistantSetupOutput,
) {
  return need === "ai"
    ? { isMet: setup.isAiReady, text: describeAiState(setup) }
    : { isMet: setup.isSpeechReady, text: describeSpeechState(setup.speech) };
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
