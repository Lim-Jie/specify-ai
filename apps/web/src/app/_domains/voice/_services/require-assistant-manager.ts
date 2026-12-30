import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

/** Refuses anybody but the owners and admins of the Organization. */
export async function requireAssistantManager(
  { organizationId, userId }: { organizationId: string; userId: string },
  db: Pick<typeof prisma, "member"> = prisma,
) {
  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError(
      "Only owners and admins can change what the assistant runs on.",
    );
  }
}
