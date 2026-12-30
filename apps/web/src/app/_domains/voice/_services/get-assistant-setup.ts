import { ForbiddenError } from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import { SpeechKeySchema } from "@workspace/voice-protocol";
import {
  type AiConnectionRef,
  formatConnectionRef,
  readConnectionRef,
} from "../_helpers/ai-connection-ref";
import {
  decideAiConnection,
  isUsableHere,
} from "../_helpers/decide-ai-connection";
import type { AgentReport } from "../_helpers/read-agent-report";
import { isAiKeyReadable, isAiKeyStorageConfigured } from "./ai-key-crypto";
import { getAgentReport } from "./get-agent-report";
import type { GetAssistantSetupInput } from "./get-assistant-setup.schema";
import { getSubscriptionStates } from "./get-subscription-states";

/**
 * What the voice assistant of an Organization runs on and listens with, for the
 * Integrations page and the set-up after onboarding. No key, token or sign-in
 * leaves this function, and only owners and admins see whose account and which
 * address it is.
 */
export async function getAssistantSetup(
  { organizationId, userId }: GetAssistantSetupInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });
  if (!membership) throw new ForbiddenError("Access denied.");
  const canUpdate = ["owner", "admin"].includes(membership.role);

  const [organization, report] = await Promise.all([
    readOrganization(organizationId, db),
    getAgentReport(db),
  ]);
  const isLocal = isLocalInstance();
  const inUse = decideAiConnection({
    chosen: organization.aiConnectionInUse,
    stored: organization.aiConnections,
    isLocalInstance: isLocal,
    isClaudeSubscriptionRemoved: Boolean(
      organization.claudeSubscriptionRemovedAt,
    ),
  });
  const inUseId = inUse && formatConnectionRef(inUse);
  const isInUse = (connection: AiConnectionRef) =>
    formatConnectionRef(connection) === inUseId;

  const keys = organization.aiConnections.flatMap((row) => {
    const connection = readConnectionRef(row.kind, row.provider);
    if (connection?.kind !== "api_key") return [];
    return {
      provider: connection.provider,
      lastFour: row.lastFour,
      savedAt: row.updatedAt,
      baseUrl: canUpdate ? row.baseUrl : null,
      model: row.model,
      isReady: row.ciphertext === null || isAiKeyReadable(row.ciphertext),
      isUsableHere: isUsableHere(connection, { isLocalInstance: isLocal }),
      isInUse: isInUse(connection),
    };
  });
  // A server never runs on a plan, so it is not asked for one.
  const subscriptions = isLocal
    ? await getSubscriptionStates(
        { organization, report, isInUse, canUpdate },
        db,
      )
    : null;
  const speech = readSpeech(organization.speechKey, report);
  // What the voice server brings itself, for an Organization with nothing.
  const hasServerKey = Boolean(report?.server?.length);
  const running = [...keys, ...Object.values(subscriptions ?? {})].find(
    (connection) => connection.isInUse,
  );

  return {
    canUpdate,
    canStore: isAiKeyStorageConfigured(),
    inUse: toRef(inUse),
    /** What takes over once the one in use is removed. */
    successor: toRef(
      decideAiConnection({
        chosen: null,
        stored: organization.aiConnections.filter(
          ({ kind, provider }) => `${kind}:${provider}` !== inUseId,
        ),
        isLocalInstance: isLocal,
        isClaudeSubscriptionRemoved:
          Boolean(organization.claudeSubscriptionRemovedAt) ||
          isInUse({ kind: "subscription", provider: "anthropic" }),
      }),
    ),
    keys,
    subscriptions,
    speech,
    hasServerKey,
    /**
     * Whether the assistant can answer, and whether it can listen. On Grok,
     * `isAiReady` in `_helpers` adds what `getGrokStatus` says.
     */
    isAiReady: running ? running.isReady : hasServerKey,
    isSpeechReady: speech.key ? speech.key.isReady : speech.server !== null,
  };
}

export type GetAssistantSetupOutput = Awaited<
  ReturnType<typeof getAssistantSetup>
>;

/** Without its row, which holds the key. */
function toRef(connection: AiConnectionRef | null): AiConnectionRef | null {
  if (!connection) return null;
  return readConnectionRef(connection.kind, connection.provider);
}

async function readOrganization(organizationId: string, db: typeof prisma) {
  const organization = await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      aiConnectionInUse: true,
      claudeSubscriptionRemovedAt: true,
      aiConnections: { orderBy: { createdAt: "asc" } },
      chatGptSignIn: {
        select: { accessToken: true, scopes: true, email: true },
      },
      speechKey: {
        select: {
          provider: true,
          region: true,
          lastFour: true,
          ciphertext: true,
          updatedAt: true,
        },
      },
    },
  });
  if (!organization) throw new ForbiddenError("Access denied.");
  return organization;
}
export type AssistantOrganization = Awaited<
  ReturnType<typeof readOrganization>
>;

function readSpeech(
  stored: AssistantOrganization["speechKey"],
  report: AgentReport | null,
) {
  const { data: known } = SpeechKeySchema.pick({
    provider: true,
    region: true,
  }).safeParse(stored);
  return {
    key:
      stored && known
        ? {
            ...known,
            lastFour: stored.lastFour,
            savedAt: stored.updatedAt,
            isReady: isAiKeyReadable(stored.ciphertext),
          }
        : null,
    /** What the voice server listens with by its own settings. */
    server: report?.speech ?? null,
  };
}
