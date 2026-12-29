import {
  type FeedbackStatus,
  formatNarratedRecordingDuration,
  readFeedbackTitle,
} from "@/app/_domains/feedback";
import { describeVideoLocation } from "../github/format-issue-body";

// Block Kit blocks are loosely typed; we model only the shapes we emit rather
// than depending on the full Block Kit type surface.
type SlackBlock = Record<string, unknown>;

// Slack refuses a section whose text is longer, and the message with it.
const SECTION_TEXT_MAX_LENGTH = 3000;

/**
 * Slack reads `&`, `<` and `>` as control characters in mrkdwn: unescaped, a
 * Reviewer's `<!channel>` notifies the whole channel and `<Button>` vanishes.
 */
export function escapeSlackText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Cut to `maxLength` with an ellipsis, never through an entity the escape
// wrote or through an emoji: the message links to the full Feedback.
function truncateSlackText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text
    .slice(0, maxLength - 1)
    .replace(/&[a-z]{0,3}$/, "")
    .replace(/[\uD800-\uDBFF]$/, "")}…`;
}

/**
 * Identifies who moved a feedback to its current status. The "agent" actor lets
 * us distinguish automated resolutions from human ones in the badge.
 */
export type FeedbackActor = "agent" | "human";

/**
 * Renders a short status badge with an emoji prefix. The resolved state varies
 * by actor so the workspace can tell automated fixes from manual ones. The
 * "closed" status is surfaced as "Archived" per the project glossary.
 */
export function statusBadge(
  status: FeedbackStatus,
  actor: FeedbackActor,
): string {
  switch (status) {
    case "new":
      return "🆕 New";
    case "approved":
      return "👍 Approved";
    case "partially_approved":
      return "🌓 Partially approved";
    case "rejected":
      return "🚫 Rejected";
    case "in_progress":
      return "⏳ In progress";
    case "resolved":
      return actor === "agent" ? "🤖 Resolved by agent" : "✅ Resolved";
    case "closed":
      return "🗄️ Archived";
    default: {
      // Exhaustiveness guard: a new FeedbackStatus must update this badge.
      const exhaustiveCheck: never = status;
      return exhaustiveCheck;
    }
  }
}

type BuildFeedbackBlocksFeedback = {
  // Optional so a message built before ticket IDs existed still renders.
  ticketId?: string;
  reviewerName: string | null;
  comment: string;
  recordingDurationMs?: number | null;
  // "narrated" or "automatic"; null when the Feedback never had a Recording.
  recordingForm?: string | null;
  // The stored first sentence of a ready transcript only, never the sentences
  // (ADR-0028).
  firstSentence?: string | null;
  pageUrl: string | null;
  browserName: string | null;
  os: string | null;
  // Optional: absent or null on a page Feedback (ADR-0020).
  videoId?: string | null;
  videoTitle?: string | null;
  startMs?: number | null;
  endMs?: number | null;
  frameX?: number | null;
  frameY?: number | null;
  frameWidth?: number | null;
  frameHeight?: number | null;
};

type BuildFeedbackBlocksParams = {
  feedback: BuildFeedbackBlocksFeedback;
  status: FeedbackStatus;
  actor: FeedbackActor;
  dashboardUrl: string;
  // The player link, only for a Feedback that has a Recording at build time.
  playerUrl?: string | null;
  screenshotUrl: string | null;
};

type BuildFeedbackBlocksResult = {
  blocks: SlackBlock[];
  text: string;
};

/**
 * Builds the Slack Block Kit payload for a feedback notification. Pure: callers
 * pass a freshly minted screenshot URL since signed asset URLs are short-lived.
 */
export function buildFeedbackBlocks({
  feedback,
  status,
  actor,
  dashboardUrl,
  playerUrl = null,
  screenshotUrl,
}: BuildFeedbackBlocksParams): BuildFeedbackBlocksResult {
  const reviewerName = escapeSlackText(feedback.reviewerName ?? "Anonymous");
  const heading = feedback.ticketId
    ? `*${escapeSlackText(feedback.ticketId)}* · *${reviewerName}*\n`
    : `*${reviewerName}*\n`;
  const comment = truncateSlackText(
    escapeSlackText(formatSlackTitle(feedback)),
    SECTION_TEXT_MAX_LENGTH - heading.length,
  );
  const narrated = feedback.recordingForm === "narrated";

  const blocks: SlackBlock[] = [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `${heading}${comment}`,
      },
    },
  ];

  const contextElements: SlackBlock[] = [];

  // A video Feedback names the Video, the time and the position on the frame
  // where a page Feedback links its page.
  if (feedback.videoId) {
    contextElements.push({
      type: "mrkdwn",
      text: describeVideoLocation(feedback).map(escapeSlackText).join(" · "),
    });
  } else if (feedback.pageUrl) {
    // A `|` would end the address and start the link's label.
    const address = escapeSlackText(feedback.pageUrl.replace(/\|/g, "%7C"));
    contextElements.push({
      type: "mrkdwn",
      text: `<${address}|${escapeSlackText(feedback.pageUrl)}>`,
    });
  }

  const environment = [feedback.browserName, feedback.os]
    .filter((part): part is string => Boolean(part))
    .map(escapeSlackText)
    .join(" · ");

  if (environment) {
    contextElements.push({ type: "mrkdwn", text: environment });
  }

  // The duration is cleared with a removed Recording, so it goes with it.
  if (narrated && feedback.recordingDurationMs) {
    contextElements.push({
      type: "mrkdwn",
      text: formatNarratedRecordingDuration(feedback.recordingDurationMs),
    });
  }

  // Slack rejects a context block without elements.
  if (contextElements.length > 0) {
    blocks.push({ type: "context", elements: contextElements });
  }

  if (screenshotUrl) {
    blocks.push({
      type: "image",
      image_url: screenshotUrl,
      alt_text: feedback.videoId ? "Video frame" : "Feedback screenshot",
    });
  }

  blocks.push({
    type: "section",
    text: {
      type: "mrkdwn",
      text: `*Status:* ${statusBadge(status, actor)}`,
    },
  });

  const openButton = {
    type: "button",
    text: { type: "plain_text", text: "Open in Specify" },
    url: dashboardUrl,
  };

  // A section holds a single accessory, so two buttons need an actions block.
  if (playerUrl) {
    blocks.push({
      type: "actions",
      elements: [
        openButton,
        {
          type: "button",
          text: {
            type: "plain_text",
            text: narrated ? "Play narrated recording" : "Play recording",
          },
          url: playerUrl,
        },
      ],
    });
  } else {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `<${dashboardUrl}|Open in Specify>`,
      },
      accessory: openButton,
    });
  }

  const text = `New feedback from ${reviewerName}: ${comment}`;

  return { blocks, text };
}

/**
 * The title rule styled by source: the note as written, the first sentence in
 * quotes so the channel can tell it was spoken, the label as is.
 */
function formatSlackTitle(feedback: BuildFeedbackBlocksFeedback): string {
  const title = readFeedbackTitle(feedback);
  return title.source === "firstSentence" ? `"${title.text}"` : title.text;
}
