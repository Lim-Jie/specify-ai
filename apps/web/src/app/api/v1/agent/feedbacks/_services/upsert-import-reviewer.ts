import { createReviewerRecord } from "@/app/_domains/project/_services/create-reviewer-record";
import { prisma } from "@workspace/db";
import crypto from "crypto";

export const DEFAULT_IMPORT_REVIEWER_NAME = "Imported feedback";

/**
 * The Reviewer an import attributes its Feedback to: the existing one under
 * that name, or a new one. A revoked Reviewer stays revoked: the name may be a
 * real person's, and reactivating them would bring back their link, browsers
 * and PIN.
 *
 * Named `upsert-` rather than `get-or-create-`: it writes, and a read verb
 * promises it does not.
 *
 * Imported reviewers never authenticate via the widget, but `reviewer.token`
 * is unique + required — generate an unguessable hashed value to fill it.
 */
export async function upsertImportReviewer(
  projectId: string,
  name: string,
  db: typeof prisma = prisma,
) {
  // A name proves nobody: a visitor of a Share link claims any free one, and a
  // Reviewer of the team may have an email address that would then be told
  // about Feedback they never gave. So only a Reviewer like the ones an import
  // creates, with no Video, no PIN and no address, is reused.
  const existing = await db.reviewer.findFirst({
    where: { projectId, name, videoId: null, pinHash: null, email: null },
    select: { id: true, name: true },
  });
  if (existing) return existing;

  const rawToken = `imported_${crypto.randomUUID()}`;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const created = await createReviewerRecord(
    { projectId, name, token: tokenHash },
    db,
  );
  return { id: created.id, name: created.name };
}

export type UpsertImportReviewerOutput = Awaited<
  ReturnType<typeof upsertImportReviewer>
>;
