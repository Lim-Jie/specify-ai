import {
  type FeedbackStatus,
  readTicketId,
  readTitleFirstSentence,
} from "@/app/_domains/feedback";
import { prisma } from "@workspace/db";

import { buildFeedbackDashboardUrl } from "../../_helpers/build-feedback-dashboard-url";
import { isReachableByGitHub as isPublicAddress } from "../../_helpers/github/is-reachable-by-github";
import {
  buildFeedbackBlocks,
  type FeedbackActor,
} from "../../_helpers/slack/build-feedback-blocks";
import { isSlackRefusal } from "../../_helpers/slack/is-slack-refusal";
import type { FindSlackFeedbackOutput } from "./find-slack-feedback";
import { getFreshScreenshotUrl } from "./get-fresh-screenshot-url";
import { sendSlackMessage } from "./send-slack-message";
import { postMessage, updateMessage } from "./slack-client";
import { decryptSlackToken } from "./token-crypto";
import { updateSlackHealth } from "./update-slack-health";

type SlackFeedback = NonNullable<FindSlackFeedbackOutput>;

type SyncSlackFeedbackMessageArgs = {
  feedback: SlackFeedback;
  status: FeedbackStatus;
  actor: FeedbackActor;
};

// The message was deleted in Slack, posted by an app that is gone, or its
// channel or workspace no longer allows an edit. The link itself may be fine.
const MESSAGE_ERRORS = [
  "cant_update_message",
  "edit_window_closed",
  "is_inactive",
  "message_not_found",
];

/**
 * Posts the announcement of a Feedback to the channel of its Project, or brings
 * the one already posted up to date.
 */
export async function syncSlackFeedbackMessage(
  { feedback, status, actor }: SyncSlackFeedbackMessageArgs,
  db: typeof prisma = prisma,
) {
  const link = feedback.project.slackLink;
  if (!link) return { skipped: "no_slack_link" };
  if (!link.enabled) return { skipped: "slack_link_disabled" };
  if (!link.linkHealthy) return { skipped: "slack_link_unhealthy" };
  const { installation } = link;
  if (installation.healthState !== "connected") {
    return { skipped: "slack_reconnect_required" };
  }

  const botToken = decryptSlackToken(installation.botToken);
  const message = await buildMessage({ feedback, status, actor });
  const posted = feedback.slackMessage;

  try {
    if (posted) {
      await sendSlackMessage(message, (form) =>
        updateMessage({
          botToken,
          channel: posted.channelId,
          ts: posted.messageTs,
          ...form,
        }),
      );
      await db.feedbackSlackMessage.update({
        where: { id: posted.id },
        data: { lastSyncAt: new Date() },
      });
      return { updated: true };
    }

    const { channel, ts } = await sendSlackMessage(message, (form) =>
      postMessage({ botToken, channel: link.channelId, ...form }),
    );
    await db.feedbackSlackMessage.create({
      data: {
        feedbackId: feedback.id,
        projectSlackLinkId: link.id,
        channelId: channel,
        messageTs: ts,
      },
    });
    return { posted: true, messageTs: ts };
  } catch (error) {
    if (posted && isSlackRefusal(error, MESSAGE_ERRORS)) {
      return { skipped: "slack_message_not_editable" };
    }
    const broken = await updateSlackHealth(
      {
        error,
        installation,
        // A message may sit in an earlier channel, which says nothing about
        // the one linked now: the update then matches no link.
        link: { id: link.id, channelId: posted?.channelId ?? link.channelId },
      },
      db,
    );
    if (!broken) throw error; // transient: let the job try again
    return { skipped: `slack_${broken}_marked_unhealthy` };
  }
}

async function buildMessage({
  feedback,
  status,
  actor,
}: SyncSlackFeedbackMessageArgs) {
  const screenshotUrl = await getFreshScreenshotUrl(feedback);

  return buildFeedbackBlocks({
    feedback: {
      ticketId: readTicketId(feedback),
      reviewerName: feedback.reviewer.name,
      comment: feedback.comment,
      recordingDurationMs: feedback.recordingDurationMs,
      recordingForm: feedback.recordingForm,
      firstSentence: readTitleFirstSentence(feedback.transcript),
      pageUrl: feedback.pageUrl,
      browserName: feedback.browserName,
      os: feedback.os,
      videoId: feedback.videoId,
      videoTitle: feedback.video?.title,
      startMs: feedback.startMs,
      endMs: feedback.endMs,
      frameX: feedback.frameX,
      frameY: feedback.frameY,
      frameWidth: feedback.frameWidth,
      frameHeight: feedback.frameHeight,
    },
    status,
    actor,
    dashboardUrl: buildFeedbackDashboardUrl(feedback),
    // Read at each build, so a rebuild drops the button after a removal and
    // adds it for a Recording that came in late.
    playerUrl: feedback.recordingId
      ? buildFeedbackDashboardUrl(feedback, { player: true })
      : null,
    // Slack cannot open an address on this computer or in a private network.
    screenshotUrl:
      screenshotUrl && isPublicAddress(screenshotUrl) ? screenshotUrl : null,
  });
}
