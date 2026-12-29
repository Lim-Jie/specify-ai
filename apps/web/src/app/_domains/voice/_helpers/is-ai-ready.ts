import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import type { ProgramSignIn } from "../_types/program-sign-in";

type AiReadiness = Pick<GetAssistantSetupOutput, "isAiReady" | "subscriptions">;

/**
 * Whether the assistant can answer. The set-up knows it for everything but Grok,
 * whose program is asked on its own.
 */
export function isAiReady(
  { isAiReady: isReadySoFar, subscriptions }: AiReadiness,
  grokSignIn: ProgramSignIn | null,
): boolean {
  if (!subscriptions?.grok.isInUse) return isReadySoFar;
  return isReadySoFar && grokSignIn?.isSignedIn === true;
}
