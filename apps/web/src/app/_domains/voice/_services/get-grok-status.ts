import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { GetAssistantSetupInput } from "./get-assistant-setup.schema";
import { getGrokSignIn } from "./get-grok-sign-in";

/**
 * How the `grok` program of this computer is signed in. Apart from the set-up,
 * which must not wait for it: the program can take seconds to say.
 */
export async function getGrokStatus(
  { organizationId, userId }: GetAssistantSetupInput & { userId: string },
  db: typeof prisma = prisma,
  readSignIn: typeof getGrokSignIn = getGrokSignIn,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId },
    select: { id: true },
  });
  if (!membership) throw new ForbiddenError("Access denied.");

  return { signIn: await readSignIn() };
}

export type GetGrokStatusOutput = Awaited<ReturnType<typeof getGrokStatus>>;
