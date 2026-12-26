import { generateApiKey } from "@/app/_domains/project/_helpers/generate-api-key";
import { generatePublicId } from "@/app/_domains/project/_helpers/generate-public-id";
import { findFreeTicketPrefix } from "@/app/_domains/project/_services/find-free-ticket-prefix";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

export async function createProject(
  {
    organizationId,
    userId,
    name,
    siteUrl,
  }: {
    organizationId: string;
    userId: string;
    name: string;
    siteUrl: string;
  },
  db: typeof prisma = prisma,
) {
  const membership = await db.member.findFirst({
    where: {
      organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  // The denial needs the loaded membership, so it belongs here rather than at
  // the transport edge.
  if (!membership) {
    throw new ForbiddenError("You do not have permission to create a project.");
  }

  const { raw, hash, lastFour } = generateApiKey();

  const project = await db.project.create({
    data: {
      name,
      siteUrl,
      publicId: generatePublicId(),
      ticketPrefix: await findFreeTicketPrefix(
        { organizationId, projectName: name },
        db,
      ),
      apiKeyHash: hash,
      apiKeyLastFour: lastFour,
      organizationId,
      widgetConfig: {
        create: {},
      },
    },
  });

  return {
    id: project.id,
    name: project.name,
    publicId: project.publicId,
    rawApiKey: raw,
  };
}
