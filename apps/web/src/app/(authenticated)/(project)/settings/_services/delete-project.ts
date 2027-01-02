import { deleteWebhookEventSnapshots } from "@/app/_domains/webhooks/_services/delete-webhook-event-snapshots";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { deleteAssets } from "@/server/storage/delete-assets";
import { prisma } from "@workspace/db";
import type { DeleteProjectInput } from "./delete-project.schema";
import { listProjectAssetIds } from "./list-project-asset-ids";

export async function deleteProject(
  { projectId, userId }: DeleteProjectInput & { userId: string },
  db: typeof prisma = prisma,
  deleteSnapshots: typeof deleteWebhookEventSnapshots = deleteWebhookEventSnapshots,
) {
  const project = await db.project.findUnique({ where: { id: projectId } });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  // Membership in the Project's Organization needs the loaded Project, so the
  // denial lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: {
      organizationId: project.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const assetIds = await listProjectAssetIds({ projectIds: [projectId] }, db);

  await db.$transaction(async (tx) => {
    await deleteSnapshots({ projectId }, { db: tx });
    await tx.project.delete({ where: { id: projectId } });
  });

  await deleteAssets(assetIds);

  return { id: projectId };
}
