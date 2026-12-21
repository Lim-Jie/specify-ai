import { prisma } from "@workspace/db";
import { pickReviewerColorSlot } from "../_helpers/pick-reviewer-color-slot";

type CreateReviewerRecordInput = {
  projectId: string;
  videoId?: string;
  name: string;
  /** The hash that is stored, never the raw token. */
  token: string;
  pinHash?: string;
  pinEncrypted?: string;
};

const MAX_ATTEMPTS = 5;

/** Stores a Reviewer with an avatar colour nobody else in the Project has. */
export async function createReviewerRecord(
  input: CreateReviewerRecordInput,
  db: typeof prisma = prisma,
) {
  const { projectId } = input;
  for (let attempt = 1; ; attempt += 1) {
    const others = await db.reviewer.findMany({
      where: { projectId },
      select: { colorSlot: true },
    });
    const colorSlot = pickReviewerColorSlot(
      others.map((reviewer) => reviewer.colorSlot),
    );
    try {
      return await db.reviewer.create({ data: { ...input, colorSlot } });
    } catch (error) {
      // Only a colour that another request took in between is worth another go.
      const winner = await db.reviewer.findFirst({
        where: { projectId, colorSlot },
        select: { id: true },
      });
      if (!winner || attempt === MAX_ATTEMPTS) throw error;
    }
  }
}
