import { isCloud } from "@/utils/environment/env";
import { prisma } from "@workspace/db";

/**
 * Makes the first User of a self-hosted instance to verify an address its
 * admin. Called before Better Auth stores the verification, and stores it
 * together with the role: of two Users verifying at the same moment, the one
 * who waited for the lock finds the other already verified.
 */
export async function promoteFirstVerifiedUser(
  userId: string,
  db: typeof prisma = prisma,
) {
  if (isCloud()) return;

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('first-verified-user'))`;
    // Any verified User, not only an admin: when the admin of a running
    // instance leaves, the role must not fall to the next person who signs up.
    const verifiedUser = await tx.user.findFirst({
      where: { emailVerified: true },
      select: { id: true },
    });
    if (verifiedUser) return;

    // Earlier versions gave the role at sign-up, to an address nobody had proven.
    await tx.user.updateMany({
      where: { role: "admin" },
      data: { role: "user" },
    });
    await tx.user.update({
      where: { id: userId },
      data: { emailVerified: true, role: "admin" },
    });
    console.info(`[audit] user.promoted userId=${userId}`);
  });
}
