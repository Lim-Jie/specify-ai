import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { OfferedModel } from "@workspace/voice-protocol";
import type { AiConnectionRef } from "../_helpers/ai-connection-ref";
import type { AiConnectionRefInput } from "./ai-connection-ref.schema";
import { getAgentReport } from "./get-agent-report";
import { listConnectionModels } from "./list-connection-models";
import { requireAssistantManager } from "./require-assistant-manager";

/** What a connection can be set to, for its owners and admins. */
export async function getConnectionModels(
  { organizationId, userId, ...ref }: AiConnectionRefInput & { userId: string },
  db: typeof prisma = prisma,
): Promise<{ models: OfferedModel[] | null }> {
  await requireAssistantManager({ organizationId, userId }, db);
  const connection: AiConnectionRef = ref;
  const [stored, report] = await Promise.all([
    db.aiConnection.findUnique({
      where: {
        organizationId_kind_provider: { organizationId, ...connection },
      },
      select: {
        kind: true,
        provider: true,
        createdAt: true,
        ciphertext: true,
        baseUrl: true,
        model: true,
      },
    }),
    getAgentReport(db),
  ]);
  if (!stored) throw new NotFoundError("This is no longer connected.");

  const models = await listConnectionModels(
    { organizationId, connection: { ...connection, stored }, report },
    db,
  );
  return { models };
}

export type GetConnectionModelsOutput = Awaited<
  ReturnType<typeof getConnectionModels>
>;
