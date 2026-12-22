import {
  anthropicKeyCipher,
  isAnthropicKeyStorageConfigured,
} from "@/app/_domains/voice/_services/anthropic-key-crypto";
import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { UpdateAnthropicApiKeyInput } from "./update-anthropic-api-key.schema";

/** Stores the Organization's key, or replaces the stored one. */
export async function updateAnthropicApiKey(
  {
    organizationId,
    apiKey,
    userId,
  }: UpdateAnthropicApiKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Only owners and admins can change the API key.");
  }

  if (!isAnthropicKeyStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this instance before you save a key.",
    );
  }

  const data = {
    ciphertext: anthropicKeyCipher.encrypt(apiKey),
    lastFour: apiKey.slice(-4),
  };

  await db.anthropicApiKey.upsert({
    where: { organizationId },
    create: { organizationId, ...data },
    update: data,
    select: { organizationId: true },
  });

  return { organizationId };
}
