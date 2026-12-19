import { isCloud } from "@/utils/environment/env";
import { prisma } from "@workspace/db";

/**
 * Whether a sign-up creates the instance's first User. That one runs a
 * self-hosted instance, so it becomes its admin.
 */
export async function isFirstAccount(): Promise<boolean> {
  if (isCloud()) return false;
  return (await prisma.user.findFirst({ select: { id: true } })) === null;
}
