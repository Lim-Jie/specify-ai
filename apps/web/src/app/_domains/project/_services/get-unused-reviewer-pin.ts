import { prisma } from "@workspace/db";
import { generateReviewerPin } from "../_helpers/reviewer-pin";

/** A new PIN that no other Reviewer of the Project has. */
export async function getUnusedReviewerPin(
  projectId: string,
  db: typeof prisma = prisma,
) {
  for (;;) {
    const pin = generateReviewerPin();
    const holder = await db.reviewer.findFirst({
      where: { projectId, pinHash: pin.hash },
      select: { id: true },
    });
    if (!holder) return pin;
  }
}

export type GetUnusedReviewerPinOutput = Awaited<
  ReturnType<typeof getUnusedReviewerPin>
>;
