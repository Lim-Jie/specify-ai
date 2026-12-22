import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { DeleteAnthropicApiKeyInput } from "./delete-anthropic-api-key.schema";

/** Forgets the Organization's key. It is not revoked at Anthropic. */
export async function deleteAnthropicApiKey(
  { organizationId, userId }: DeleteAnthropicApiKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Only owners and admins can remove the API key.");
  }

  await db.anthropicApiKey.deleteMany({ where: { organizationId } });

  return { organizationId };
}
