import { prisma } from "@workspace/db";

type CompleteOnboardingInput = {
  userId: string;
  /** The one an invited User joined, or null for a User's own. */
  organizationId: string | null;
};

/**
 * Lets the User into the dashboard. Whoever may change what the voice assistant
 * runs on is asked for it there once.
 */
export async function completeOnboarding(
  { userId, organizationId }: CompleteOnboardingInput,
  db: typeof prisma = prisma,
) {
  const manages = await db.member.findFirst({
    where: {
      userId,
      role: { in: ["owner", "admin"] },
      ...(organizationId ? { organizationId } : {}),
    },
    select: { id: true },
  });

  // Only the first time: a repeated request must not bring the set-up back.
  await db.user.updateMany({
    where: { id: userId, onboardingCompleted: false },
    data: { onboardingCompleted: true, needsAssistantSetup: manages !== null },
  });

  return { success: true };
}
