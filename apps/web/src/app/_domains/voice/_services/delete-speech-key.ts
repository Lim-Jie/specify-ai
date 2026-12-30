import { prisma } from "@workspace/db";
import type { DeleteSpeechKeyInput } from "./delete-speech-key.schema";
import { requireAssistantManager } from "./require-assistant-manager";

/** Forgets the Organization's key. It is not revoked at its provider. */
export async function deleteSpeechKey(
  { organizationId, userId }: DeleteSpeechKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  await db.speechKey.deleteMany({ where: { organizationId } });
  return { organizationId };
}
