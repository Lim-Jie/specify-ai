import {
  BadRequestError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { SPEECH_PROVIDER_FACTS } from "../_helpers/ai-providers";
import { describeKeyFailure } from "../_helpers/describe-key-failure";
import { SONIOX_REGIONS } from "../_helpers/soniox-regions";
import { aiKeyCipher, isAiKeyStorageConfigured } from "./ai-key-crypto";
import { checkSpeechProviderKey } from "./ai-provider-client";
import { requireAssistantManager } from "./require-assistant-manager";
import type { UpdateSpeechKeyInput } from "./update-speech-key.schema";

/**
 * Stores the Organization's key for speech-to-text once its provider knows it,
 * or replaces the stored one.
 */
export async function updateSpeechKey(
  {
    organizationId,
    provider,
    apiKey,
    region: chosenRegion,
    userId,
  }: UpdateSpeechKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  if (!isAiKeyStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this instance before you save a key.",
    );
  }

  const region = provider === "soniox" ? chosenRegion : null;
  const problem = await checkSpeechProviderKey({ provider, apiKey, region });
  if (problem) {
    const { name } = SPEECH_PROVIDER_FACTS[provider];
    const message =
      region && problem.failure === "refused"
        ? `Soniox did not accept this key in the region ${SONIOX_REGIONS[region].name}. A key works only in the region of its project.`
        : describeKeyFailure({ failure: problem.failure, company: name });
    throw problem.failure === "refused" || problem.failure === "forbidden"
      ? new BadRequestError(message)
      : new PreconditionFailedError(message);
  }

  const data = {
    provider,
    region,
    ciphertext: aiKeyCipher.encrypt(apiKey),
    lastFour: apiKey.slice(-4),
  };
  await db.speechKey.upsert({
    where: { organizationId },
    create: { organizationId, ...data },
    update: data,
    select: { organizationId: true },
  });

  return { organizationId, provider };
}
