import { generateReviewerToken } from "@/app/_domains/project/_helpers/generate-reviewer-token";
import { hashReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import { prisma } from "@workspace/db";
import type { CreateReviewerBrowserInput } from "./create-reviewer-browser.schema";

/**
 * Switches the Widget on in one more browser of the Reviewer the PIN belongs
 * to, and returns the token that browser keeps. Null when no active Reviewer of
 * the Project has the PIN.
 */
export async function createReviewerBrowser(
  { projectId, pin }: CreateReviewerBrowserInput & { projectId: string },
  db: typeof prisma = prisma,
) {
  const reviewer = await db.reviewer.findFirst({
    where: { projectId, pinHash: hashReviewerPin(pin), isActive: true },
    select: { id: true },
  });
  if (!reviewer) return null;

  const token = generateReviewerToken();
  await db.reviewerBrowser.create({
    data: { reviewerId: reviewer.id, tokenHash: token.hash },
  });
  return { reviewerToken: token.raw };
}
