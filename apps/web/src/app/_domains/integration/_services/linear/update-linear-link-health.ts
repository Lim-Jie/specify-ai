import { prisma } from "@workspace/db";
import {
  LinearPermissionError,
  LinearTeamUnavailableError,
} from "./linear-errors";

/**
 * Keeps why Linear turned a write down on the Project link, where the settings
 * of the Project say it: a job has nobody to tell. Other failures leave it alone.
 */
export async function updateLinearLinkHealth(
  {
    projectLinearLinkId,
    error,
  }: { projectLinearLinkId: string; error: unknown },
  db: typeof prisma = prisma,
) {
  const linkHealthIssue = describeIssue(error);
  if (!linkHealthIssue) return;

  // The Project may have been unlinked in the meantime.
  await db.projectLinearLink.updateMany({
    where: { id: projectLinearLinkId },
    data: { linkHealthIssue },
  });
}

function describeIssue(error: unknown) {
  if (error instanceof LinearPermissionError) return "missing_permission";
  if (error instanceof LinearTeamUnavailableError) return "stale_team";
  return null;
}
