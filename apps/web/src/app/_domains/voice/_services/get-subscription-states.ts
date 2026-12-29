import type { prisma } from "@workspace/db";
import type { ReportModels } from "@workspace/voice-protocol";
import type { AiConnectionRef } from "../_helpers/ai-connection-ref";
import { readPlanUsage } from "../_helpers/read-plan-usage";
import { VOICE_SETTINGS_ID } from "../_helpers/voice-settings-defaults";
import { isAiKeyReadable } from "./ai-key-crypto";
import { PLAN_SCOPE } from "./chatgpt/chatgpt-client";
import type { AssistantOrganization } from "./get-assistant-setup";
import { getClaudeCodeSignIn } from "./get-claude-code-sign-in";
import { getGrokSignIn } from "./get-grok-sign-in";

type GetSubscriptionStatesInput = {
  organization: AssistantOrganization;
  report: ReportModels | null;
  isInUse: (connection: AiConnectionRef) => boolean;
  /** Whether to say whose ChatGPT account it is. */
  canUpdate: boolean;
};

/** The three plans a local instance can run on, each with what it lacks. */
export async function getSubscriptionStates(
  { organization, report, isInUse, canUpdate }: GetSubscriptionStatesInput,
  db: typeof prisma,
) {
  const [claude, grok, settings] = await Promise.all([
    getClaudeCodeSignIn(),
    getGrokSignIn(),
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
      isReady: (grok?.isSignedIn ?? false) && !isGrokRefused,
      isConnected: Boolean(find("xai")),
      /** Null when the `grok` program is missing or gave no status. */
      signIn: grok,
      isRefused: isGrokRefused,
      model: find("xai")?.model ?? null,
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
