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
import type { FindSlackFeedbackOutput } from "./find-slack-feedback";
import { getFreshScreenshotUrl } from "./get-fresh-screenshot-url";
import { postMessage, updateMessage } from "./slack-client";
import { SlackRequestError } from "./slack-request-error";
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

// Slack downloads the picture before it posts, and refuses the whole message
// when it cannot, or when the channel takes no pictures.
const PICTURE_ERRORS = ["invalid_blocks", "posting_to_channel_denied"];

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
  const { blocks, text } = await buildMessage({ feedback, status, actor });
  const posted = feedback.slackMessage;

  try {
    if (posted) {
      await sendWithPicture(blocks, (sentBlocks) =>
        updateMessage({
          botToken,
          channel: posted.channelId,
          ts: posted.messageTs,
          blocks: sentBlocks,
          text,
        }),
      );
      await db.feedbackSlackMessage.update({
        where: { id: posted.id },
        data: { lastSyncAt: new Date() },
      });
      return { updated: true };
    }

    const { channel, ts } = await sendWithPicture(blocks, (sentBlocks) =>
      postMessage({
        botToken,
        channel: link.channelId,
        blocks: sentBlocks,
        text,
      }),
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
    if (posted && isRefusedWith(error, MESSAGE_ERRORS)) {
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

type SlackBlocks = Awaited<ReturnType<typeof buildMessage>>["blocks"];

/** Sends the message without its picture when the picture is what Slack refuses. */
async function sendWithPicture<Sent>(
  blocks: SlackBlocks,
  send: (blocks: SlackBlocks) => Promise<Sent>,
): Promise<Sent> {
  try {
    return await send(blocks);
  } catch (error) {
    const blocksWithoutPicture = blocks.filter(({ type }) => type !== "image");
    if (
      blocksWithoutPicture.length === blocks.length ||
      !isRefusedWith(error, PICTURE_ERRORS)
    ) {
      throw error;
    }
    return send(blocksWithoutPicture);
  }
}

function isRefusedWith(error: unknown, codes: string[]) {
  return (
    error instanceof SlackRequestError &&
    error.code !== null &&
    codes.includes(error.code)
  );
}
