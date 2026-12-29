import { prisma } from "@workspace/db";
import { type SpeechKey, SpeechKeySchema } from "@workspace/voice-protocol";
import { aiKeyCipher } from "./ai-key-crypto";

/**
 * What the voice agent listens with, or null for its own settings. For the
 * internal API alone. A key this server cannot read throws, as an AI key does.
 */
export async function getSpeechKey(
  { organizationId }: { organizationId: string },
  db: Pick<typeof prisma, "speechKey"> = prisma,
): Promise<SpeechKey | null> {
  const key = await db.speechKey.findUnique({
    where: { organizationId },
    select: { provider: true, ciphertext: true, region: true },
  });
  if (!key) return null;
  return SpeechKeySchema.parse({
    provider: key.provider,
    apiKey: aiKeyCipher.decrypt(key.ciphertext),
    region: key.region,
  });
}

export type GetSpeechKeyOutput = Awaited<ReturnType<typeof getSpeechKey>>;
