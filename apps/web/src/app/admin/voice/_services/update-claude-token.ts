import {
  claudeTokenCipher,
  isClaudeTokenStorageConfigured,
} from "@/app/_domains/voice/_services/claude-token-crypto";
import { VOICE_SETTINGS_ID } from "@/app/_domains/voice";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { Prisma } from "@workspace/db/types";
import type { UpdateClaudeTokenInput } from "./update-claude-token.schema";

/** Stores the subscription token, or replaces the stored one. */
export async function updateClaudeToken(
  { token }: UpdateClaudeTokenInput,
  db: typeof prisma = prisma,
) {
  if (!isClaudeTokenStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this instance before you save a token.",
    );
  }

  const data = {
    claudeTokenCiphertext: claudeTokenCipher.encrypt(token),
    claudeTokenLastFour: token.slice(-4),
    claudeTokenSetAt: new Date(),
    // The stored limit belongs to the previous token's subscription, and a
    // reached one would hold the new token back.
    planUsage: Prisma.DbNull,
    planUsageAt: null,
  };

  await db.voiceSettings.upsert({
    where: { id: VOICE_SETTINGS_ID },
    create: { id: VOICE_SETTINGS_ID, ...data },
    update: data,
    select: { id: true },
  });
}
