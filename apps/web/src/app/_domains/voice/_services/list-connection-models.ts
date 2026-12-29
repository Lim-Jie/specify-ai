import { PreconditionFailedError } from "@/server/errors/domain-errors";
import type { prisma } from "@workspace/db";
import type { OfferedModel } from "@workspace/voice-protocol";
import type { AgentReport } from "../_helpers/read-agent-report";
import { aiKeyCipher } from "./ai-key-crypto";
import { getChatGptAccess } from "./chatgpt/chatgpt-token-access";
import type { GetAiConnectionInUseOutput } from "./get-ai-connection-in-use";
import { listAiModels } from "./list-ai-models";

type ListConnectionModelsInput = {
  organizationId: string;
  /** Null for the voice server's own key. */
  connection: GetAiConnectionInUseOutput;
  report: AgentReport | null;
};

/**
 * The models a connection can use, or null when nobody says. What the voice
 * agent holds only the agent can ask, and it reports an empty list for a
 * sign-in it does not have.
 */
export async function listConnectionModels(
  { organizationId, connection, report }: ListConnectionModelsInput,
  db: typeof prisma,
): Promise<OfferedModel[] | null> {
  if (!connection) return report?.server ?? null;
  if (connection.kind === "api_key") {
    const { ciphertext = null, baseUrl = null } = connection.stored ?? {};
    return listAiModels({
      organizationId,
      connection,
      fingerprint: `${ciphertext ?? ""} ${baseUrl ?? ""}`,
      readSecret: () => ({
        apiKey: ciphertext === null ? null : aiKeyCipher.decrypt(ciphertext),
        baseUrl,
      }),
    });
  }
  if (connection.provider === "anthropic") return report?.subscription ?? null;
  if (connection.provider === "xai") return report?.grok ?? null;

  const signIn = await db.chatGptSignIn.findUnique({
    where: { organizationId },
    select: { clientId: true, accessToken: true },
  });
  // The token is another one each hour, and the account still the same.
  if (!signIn?.accessToken) return [];
  return listAiModels({
    organizationId,
    connection,
    fingerprint: signIn.clientId,
    readSecret: async () => {
      const access = await getChatGptAccess({ organizationId }, db);
      if (!access) {
        throw new PreconditionFailedError("Sign in with ChatGPT again.");
      }
      return { apiKey: access.accessToken, baseUrl: null };
    },
  });
}

export type ListConnectionModelsOutput = Awaited<
  ReturnType<typeof listConnectionModels>
>;
