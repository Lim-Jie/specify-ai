import { prisma } from "@workspace/db";
import type { AiSignIn } from "@workspace/voice-protocol";
import { aiKeyCipher } from "./ai-key-crypto";
import { getChatGptAccess } from "./chatgpt/chatgpt-token-access";
import { getAiConnectionInUse } from "./get-ai-connection-in-use";

/**
 * What the voice agent signs in with, or null for its own key. For the internal
 * API alone: it holds the key itself.
 *
 * A key this server cannot read throws: without it the agent would quietly run
 * on another one, billed to somebody else. A ChatGPT sign-in that is no longer
 * accepted keeps its place, without a token, for the same reason.
 */
export async function getAiSignIn(
  { organizationId }: { organizationId: string },
  db: typeof prisma = prisma,
): Promise<AiSignIn | null> {
  const connection = await getAiConnectionInUse({ organizationId }, db);
  if (!connection) return null;

  if (connection.kind === "api_key") {
    const { ciphertext = null, baseUrl = null } = connection.stored ?? {};
    return {
      kind: "api_key",
      provider: connection.provider,
      apiKey: ciphertext === null ? null : aiKeyCipher.decrypt(ciphertext),
      baseUrl,
    };
  }

  const access =
    connection.provider === "openai"
      ? await getChatGptAccess({ organizationId }, db)
      : null;
  return {
    kind: "subscription",
    provider: connection.provider,
    accessToken: access?.accessToken ?? null,
    expiresAt: access?.expiresAt.toISOString() ?? null,
  };
}

export type GetAiSignInOutput = Awaited<ReturnType<typeof getAiSignIn>>;
