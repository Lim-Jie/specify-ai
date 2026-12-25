import { createReviewerRecord } from "@/app/_domains/project/_services/create-reviewer-record";
import { prisma } from "@workspace/db";
import crypto from "crypto";

export const DEFAULT_IMPORT_REVIEWER_NAME = "Imported feedback";

/**
 * The Reviewer an import attributes its Feedback to: a new one for every
 * import, under the name the import gives. A name proves nobody, so an import
 * never joins an existing Reviewer that carries it: a visitor of a Share link
 * claims any free name, and a Reviewer given an email address later would be
 * told about Feedback someone else gave.
 *
 * Imported reviewers never authenticate via the widget, but `reviewer.token`
 * is unique + required — generate an unguessable hashed value to fill it.
 */
export async function createImportReviewer(
  projectId: string,
  name: string,
  db: typeof prisma = prisma,
) {
  const rawToken = `imported_${crypto.randomUUID()}`;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const created = await createReviewerRecord(
    { projectId, name, token: tokenHash },
    db,
  );
  return { id: created.id, name: created.name };
}
