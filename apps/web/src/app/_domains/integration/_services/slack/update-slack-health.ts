import { prisma } from "@workspace/db";

import { classifySlackError } from "../../_helpers/slack/describe-slack-error";
import { SlackRequestError } from "./slack-request-error";

type UpdateSlackHealthArgs = {
  error: unknown;
  installation: {
    id: string;
    /** As stored: a refusal says nothing about a token that replaced it. */
    botToken: string;
  };
  /** The Project link whose channel was used, when there was one. */
  link?: { id: string; channelId: string };
};

/**
 * Records what a refusal from Slack breaks for good, so the dashboard says it
 * and no job keeps trying. Returns what it recorded, or null for a failure that
 * may pass, which the caller handles.
 */
export async function updateSlackHealth(
  { error, installation, link }: UpdateSlackHealthArgs,
  db: typeof prisma = prisma,
) {
  if (!(error instanceof SlackRequestError) || error.code === null) return null;
  const scope = classifySlackError(error.code);

  // `updateMany`, since the row may be gone or changed by now.
  if (scope === "connection") {
    await db.slackInstallation.updateMany({
      where: { id: installation.id, botToken: installation.botToken },
      data: { healthState: "reconnect_required", healthIssue: error.code },
    });
  }
  if (scope === "channel" && link) {
    await db.projectSlackLink.updateMany({
      where: { id: link.id, channelId: link.channelId },
      data: { linkHealthy: false, healthIssue: error.code },
    });
  }

  return scope;
}
