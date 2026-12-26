import { prisma } from "@workspace/db";
import crypto from "crypto";

function sha256Hex(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * The active Reviewer the token belongs to in the given Project, or null when
 * the token is absent, unknown or belongs to a deactivated Reviewer. A token is
 * the Reviewer's own, or that of a browser where they typed their PIN. Only its
 * hash is stored, and the stored value is never accepted as a token itself.
 * A Reviewer who came through a Video's Share link answers only on that
 * Video, never on the site, so their token opens nothing here.
 * Only the id and the name are read: the row also holds the Reviewer's email
 * address and secrets, which no caller of a Reviewer token may see.
 */
export async function findReviewerByToken(
  token: string | null,
  projectId: string,
  db: typeof prisma = prisma,
) {
  if (!token) return null;

  const hash = sha256Hex(token);

  // Tokens issued before the 20261210100000 migration are stored hashed twice,
  // and the links the dashboard handed out for them carry the first hash.
  return db.reviewer.findFirst({
    where: {
      projectId,
      isActive: true,
      videoId: null,
      OR: [
        { token: { in: [hash, sha256Hex(hash)] } },
        { browsers: { some: { tokenHash: hash } } },
      ],
    },
    select: { id: true, name: true },
  });
}

export type FindReviewerByTokenOutput = Awaited<
  ReturnType<typeof findReviewerByToken>
>;
