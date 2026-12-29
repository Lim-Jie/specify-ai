import { prisma } from "@workspace/db";

/** The set-up was closed, done or not. It does not come back. */
export async function completeAssistantSetup({ userId }: { userId: string }) {
  await prisma.user.update({
    where: { id: userId },
    data: { needsAssistantSetup: false },
    select: { id: true },
  });

  return { success: true };
}
