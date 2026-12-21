import { generateReviewerToken } from "@/app/_domains/project/_helpers/generate-reviewer-token";
import { readReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import { getUnusedReviewerPin } from "@/app/_domains/project/_services/get-unused-reviewer-pin";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { ReplaceReviewerPinInput } from "./replace-reviewer-pin.schema";

/**
 * Gives a Widget Reviewer a new PIN. The previous one stops working, and so
 * does every browser it switched on. A first PIN replaces nothing, so it leaves
 * the browsers of someone who came through an older link alone.
 */
export async function replaceReviewerPin(
  { reviewerId, userId }: ReplaceReviewerPinInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const reviewer = await db.reviewer.findUnique({
    where: { id: reviewerId },
    include: { project: true },
  });

  // A Reviewer of a Video holds a browser secret, not a PIN a User hands out.
  if (!reviewer || reviewer.videoId !== null) {
    throw new NotFoundError("Reviewer not found.");
  }

  // Ownership of the Reviewer runs through its Project's Organization, so the
  // denial needs the loaded row and lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: {
      organizationId: reviewer.project.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const pin = await getUnusedReviewerPin(reviewer.projectId, db);
  const hasPin = readReviewerPin(reviewer.pinEncrypted) !== null;

  await db.reviewer.update({
    where: { id: reviewerId },
    data: {
      pinHash: pin.hash,
      pinEncrypted: pin.encrypted,
      ...(hasPin && {
        token: generateReviewerToken().hash,
        browsers: { deleteMany: {} },
      }),
    },
  });

  return { id: reviewerId };
}
