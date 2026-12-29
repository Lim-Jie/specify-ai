"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { isAiReady } from "../_helpers/is-ai-ready";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";

/** How the `grok` program is signed in, which can take it seconds to say. */
export function useGrokStatus(organizationId: string, { enabled = true } = {}) {
  const trpc = useTRPC();
  return useQuery(
    trpc.authenticated.integrations.assistant.getGrokStatus.queryOptions(
      { organizationId },
      // In a batch, everything else on the page would wait for it.
      { enabled, trpc: { context: { skipBatch: true } } },
    ),
  );
}

type UseAiReadinessInput = {
  organizationId: string;
  setup: AssistantSetupProps["setup"] | undefined;
};

/** Whether the assistant can answer. Only Grok, while in use, is asked for it. */
export function useAiReadiness({ organizationId, setup }: UseAiReadinessInput) {
  const isOnGrok = setup?.subscriptions?.grok.isInUse ?? false;
  const grokQuery = useGrokStatus(organizationId, { enabled: isOnGrok });
  const grokSignIn = grokQuery.data?.signIn ?? null;

  return {
    isChecking: isOnGrok && grokQuery.isLoading,
    isReady: setup !== undefined && isAiReady(setup, grokSignIn),
    grokSignIn,
  };
}
