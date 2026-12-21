import { generateReviewerToken } from "@/app/_domains/project/_helpers/generate-reviewer-token";
import { createReviewerRecord } from "@/app/_domains/project/_services/create-reviewer-record";
import { getUnusedReviewerPin } from "@/app/_domains/project/_services/get-unused-reviewer-pin";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { CreateReviewerInput } from "./create-reviewer.schema";

export async function createReviewer(
  { projectId, name, userId }: CreateReviewerInput & { userId: string },
  db: typeof prisma = prisma,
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

  const pin = await getUnusedReviewerPin(projectId, db);

  const reviewer = await createReviewerRecord(
    {
      projectId,
      name,
      // Handed to nobody: a browser gets a token of its own for the PIN.
      token: generateReviewerToken().hash,
      pinHash: pin.hash,
      pinEncrypted: pin.encrypted,
    },
    db,
  );

  return { id: reviewer.id, name: reviewer.name };
}
