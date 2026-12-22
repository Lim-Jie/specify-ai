import {
  anthropicKeyCipher,
  isAnthropicKeyStorageConfigured,
} from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetAnthropicApiKeyInput } from "./get-anthropic-api-key.schema";

/** Whether the Organization has a key. The key never leaves this function. */
export async function getAnthropicApiKey(
  { organizationId, userId }: GetAnthropicApiKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { role: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const key = await db.anthropicApiKey.findUnique({
    where: { organizationId },
    select: { ciphertext: true, lastFour: true, updatedAt: true },
  });

  return {
    key: key
      ? {
          lastFour: key.lastFour,
          savedAt: key.updatedAt,
          isReadable: isReadable(key.ciphertext),
        }
      : null,
    canUpdate: ["owner", "admin"].includes(membership.role),
    canStore: isAnthropicKeyStorageConfigured(),
  };
}

export type GetAnthropicApiKeyOutput = Awaited<
  ReturnType<typeof getAnthropicApiKey>
>;

// False once the encryption key has changed: the API key must be pasted again.
function isReadable(ciphertext: string): boolean {
  try {
    anthropicKeyCipher.decrypt(ciphertext);
    return true;
  } catch {
    return false;
  }
}
