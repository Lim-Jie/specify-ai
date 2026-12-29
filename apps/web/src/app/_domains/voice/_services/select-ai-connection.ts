import {
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import {
  type AiConnectionRef,
  formatConnectionRef,
} from "../_helpers/ai-connection-ref";
import { pickStartModel, SUBSCRIPTION_NAMES } from "../_helpers/ai-providers";
import { isUsableHere } from "../_helpers/decide-ai-connection";
import type { AiConnectionRefInput } from "./ai-connection-ref.schema";
import { getAgentReport } from "./get-agent-report";
import { getClaudeCodeSignIn } from "./get-claude-code-sign-in";
import { getGrokSignIn } from "./get-grok-sign-in";
import { requireAssistantManager } from "./require-assistant-manager";

/**
 * Puts a connection of the Organization in use. The sign-ins that a program of
 * this computer keeps, Claude's and Grok's, are connected by it as well.
 */
export async function selectAiConnection(
  { organizationId, userId, ...ref }: AiConnectionRefInput & { userId: string },
  db: typeof prisma = prisma,
  readGrokSignIn: typeof getGrokSignIn = getGrokSignIn,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  const connection: AiConnectionRef = ref;
  if (!isUsableHere(connection, { isLocalInstance: isLocalInstance() })) {
    throw new PreconditionFailedError(
      "This connection is only used when Specify runs on your own computer.",
    );
  }

  const where = {
    organizationId_kind_provider: { organizationId, ...connection },
  };
  const grokModel = await requireProgram(connection, db, readGrokSignIn);
  await db.$transaction(async (tx) => {
    if (connection.kind === "subscription" && connection.provider === "xai") {
      await tx.aiConnection.upsert({
        where,
        create: { organizationId, ...connection, model: grokModel },
        update: {},
        select: { organizationId: true },
      });
    } else if (!isClaudeSubscription(connection)) {
      const stored = await tx.aiConnection.findUnique({
        where,
        select: { organizationId: true },
      });
      if (!stored) throw new NotFoundError("This is no longer connected.");
    }
    await tx.organization.update({
      where: { id: organizationId },
      data: {
        aiConnectionInUse: formatConnectionRef(connection),
        ...(isClaudeSubscription(connection)
          ? { claudeSubscriptionRemovedAt: null }
          : {}),
      },
      select: { id: true },
    });
  });

  return { organizationId, ...connection };
}

function isClaudeSubscription({ kind, provider }: AiConnectionRef) {
  return kind === "subscription" && provider === "anthropic";
}

/**
 * Refuses a plan whose program is not signed in, or did not pass the check of
 * the voice agent: the assistant would stop at once. Answers the model that a
 * new Grok connection starts with.
 */
async function requireProgram(
  connection: AiConnectionRef,
  db: typeof prisma,
  readGrokSignIn: typeof getGrokSignIn,
) {
  const { kind, provider } = connection;
  if (kind !== "subscription" || provider === "openai") return null;

  const signIn = await (provider === "anthropic"
    ? getClaudeCodeSignIn()
    : readGrokSignIn());
  if (!signIn?.isSignedIn) {
    const name = SUBSCRIPTION_NAMES[provider];
    throw new PreconditionFailedError(
      `Sign in to ${name} on this computer first, then check again.`,
    );
  }
  if (provider === "anthropic") return null;

  const report = await getAgentReport(db);
  if (report?.grokRefused) {
    throw new PreconditionFailedError(
      "This version of the Grok program could not be verified. Use an xAI API key or another AI provider.",
    );
  }
  if (!report?.grok?.length) {
    throw new PreconditionFailedError(
      "The Grok models are not there yet. They can take up to five minutes to appear after you sign in.",
    );
  }
  return pickStartModel(provider, report.grok);
}
