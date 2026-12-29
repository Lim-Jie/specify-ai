import { prisma } from "@workspace/db";
import {
  type AiConnectionRef,
  formatConnectionRef,
} from "../_helpers/ai-connection-ref";
import { aiKeyCipher } from "./ai-key-crypto";
import type { AiConnectionRefInput } from "./ai-connection-ref.schema";
import { revokeChatGptSession } from "./chatgpt/chatgpt-client";
import { requireAssistantManager } from "./require-assistant-manager";

/**
 * Takes a connection away from the Organization. A key is forgotten and stays
 * valid at its provider, a program stays signed in, and ChatGPT's session ends.
 */
export async function disconnectAiConnection(
  { organizationId, userId, ...ref }: AiConnectionRefInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  const connection: AiConnectionRef = ref;
  const { kind, provider } = connection;

  // False when OpenAI did not confirm it, which the person has to know.
  const isSessionEnded =
    kind === "subscription" && provider === "openai"
      ? await signOutOfChatGpt(organizationId, db)
      : true;

  await db.$transaction(async (tx) => {
    await tx.aiConnection.deleteMany({
      where: { organizationId, ...connection },
    });
    // Another connection takes over, as `decideAiConnection` says.
    await tx.organization.updateMany({
      where: {
        id: organizationId,
        aiConnectionInUse: formatConnectionRef(connection),
      },
      data: { aiConnectionInUse: null },
    });
    if (kind === "subscription" && provider === "anthropic") {
      await tx.organization.update({
        where: { id: organizationId },
        data: { claudeSubscriptionRemovedAt: new Date() },
        select: { id: true },
      });
    }
  });

  return { organizationId, ...connection, isSessionEnded };
}

/** The account and its client stay known, for the next sign-in. */
async function signOutOfChatGpt(organizationId: string, db: typeof prisma) {
  const signIn = await db.chatGptSignIn.findUnique({
    where: { organizationId },
    select: { clientId: true, refreshToken: true },
  });
  const isEnded = await endSession(signIn);
  await db.chatGptSignIn.updateMany({
    where: { organizationId },
    data: { accessToken: null, refreshToken: null, accessTokenExpiresAt: null },
  });
  return isEnded;
}

async function endSession(
  signIn: { clientId: string; refreshToken: string | null } | null,
) {
  if (!signIn?.refreshToken) return true;
  try {
    return await revokeChatGptSession({
      clientId: signIn.clientId,
      refreshToken: aiKeyCipher.decrypt(signIn.refreshToken),
    });
  } catch {
    // A token this server cannot read cannot be sent back either.
    return false;
  }
}
