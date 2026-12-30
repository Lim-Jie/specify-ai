import { prisma } from "@workspace/db";

/**
 * Whether the User finished onboarding as an owner or admin and has not closed
 * the voice assistant's set-up yet.
 */
export async function hasPendingAssistantSetup(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { needsAssistantSetup: true },
  });

  return user?.needsAssistantSetup ?? false;
}

export type HasPendingAssistantSetupOutput = Awaited<
  ReturnType<typeof hasPendingAssistantSetup>
>;
