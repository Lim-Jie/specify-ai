import type { prisma } from "@workspace/db";
import type { AiConnectionRef } from "../_helpers/ai-connection-ref";
import type { AgentReport } from "../_helpers/read-agent-report";
import { readPlanUsage } from "../_helpers/read-plan-usage";
import { VOICE_SETTINGS_ID } from "../_helpers/voice-settings-defaults";
import { isAiKeyReadable } from "./ai-key-crypto";
import { PLAN_SCOPE } from "./chatgpt/chatgpt-client";
import type { AssistantOrganization } from "./get-assistant-setup";
import { getClaudeCodeSignIn } from "./get-claude-code-sign-in";

type GetSubscriptionStatesInput = {
  organization: AssistantOrganization;
  report: AgentReport | null;
  isInUse: (connection: AiConnectionRef) => boolean;
  /** Whether to say whose ChatGPT account it is. */
  canUpdate: boolean;
};

/**
 * The three plans a local instance can run on, each with what it lacks. Whether
 * Grok is signed in is left to `getGrokStatus`, which can take seconds.
 */
export async function getSubscriptionStates(
  { organization, report, isInUse, canUpdate }: GetSubscriptionStatesInput,
  db: typeof prisma,
) {
  const [claude, settings] = await Promise.all([
    getClaudeCodeSignIn(),
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { planUsage: true, planUsageAt: true },
    }),
  ]);
  const find = (provider: string) =>
    organization.aiConnections.find(
      (row) => row.kind === "subscription" && row.provider === provider,
    );
  const chatGpt = find("openai");
  const chatGptStatus = readChatGptStatus(
    organization.chatGptSignIn,
    Boolean(chatGpt),
  );
  const isGrokRefused = report?.grokRefused ?? false;
  const hasGrokModels = Boolean(report?.grok?.length);
  const grok = find("xai");

  return {
    claude: {
      isInUse: isInUse({ kind: "subscription", provider: "anthropic" }),
      isReady: claude?.isSignedIn ?? false,
      isRemoved: Boolean(organization.claudeSubscriptionRemovedAt),
      /** Null when Claude Code is missing or gave no status. */
      signIn: claude,
      planUsage: readPlanUsage(settings?.planUsage),
      planUsageAt: settings?.planUsageAt ?? null,
    },
    chatGpt: {
      isInUse: isInUse({ kind: "subscription", provider: "openai" }),
      isReady: chatGptStatus === "connected",
      status: chatGptStatus,
      /** Whether an account signed in before, to go on with. */
      hasAccount: organization.chatGptSignIn !== null,
      email: canUpdate ? (organization.chatGptSignIn?.email ?? null) : null,
      model: chatGpt?.model ?? null,
    },
    grok: {
      isInUse: isInUse({ kind: "subscription", provider: "xai" }),
      /** As far as is known here: its program may still be signed out. */
      isReady: hasGrokModels && !isGrokRefused,
      isConnected: Boolean(grok),
      isRefused: isGrokRefused,
      /** False for some minutes after a sign-in, until the agent looks again. */
      hasModels: hasGrokModels,
      model: grok?.model ?? null,
    },
  };
}

export type GetSubscriptionStatesOutput = Awaited<
  ReturnType<typeof getSubscriptionStates>
>;

/**
 * - `signed_out`: never signed in, or signed out here.
 * - `ended`: OpenAI no longer accepts the sign-in, or it cannot be read.
 * - `no_plan`: signed in, without the use of the plan.
 */
export type ChatGptStatus = "signed_out" | "ended" | "no_plan" | "connected";

function readChatGptStatus(
  signIn: AssistantOrganization["chatGptSignIn"],
  isConnected: boolean,
): ChatGptStatus {
  if (!signIn?.accessToken) return isConnected ? "ended" : "signed_out";
  if (!isAiKeyReadable(signIn.accessToken)) return "ended";
  return signIn.scopes.includes(PLAN_SCOPE) ? "connected" : "no_plan";
}
