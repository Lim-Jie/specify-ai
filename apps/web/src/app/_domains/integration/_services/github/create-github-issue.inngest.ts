import {
  formatIssueBody,
  formatIssueTitle,
} from "../../_helpers/github/format-issue-body";
import { escapeIssueHtml } from "../../_helpers/github/escape-issue-html";
import { isGitHubIssueStateMirroring } from "../../_helpers/github/status-mapping";
import { getInstallationOctokit } from "./github-app";
import {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  FeedbackStatusEnum,
  readTicketId,
  readTitleFirstSentence,
} from "@/app/_domains/feedback";
import type { CustomMetadata, DiagnosticTrail } from "@workspace/widget-core";
import { buildScreenshotLink } from "../../_helpers/screenshot-link";
import { buildFeedbackDashboardUrl } from "../../_helpers/build-feedback-dashboard-url";
import { findAwaitedFeedback } from "../../_helpers/find-awaited-feedback";
import { isNarratedRecordingRemoved } from "../../_helpers/is-narrated-recording-removed";
import { refreshIssueRecording } from "../refresh-issue-recording";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { gitHubTrackerAdapter } from "./_github-tracker-adapter";
import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import {
  feedbackCreatedEvent,
  feedbackIntegrationIssueRequestedEvent,
} from "@/server/inngest/events";

export const createGitHubIssue = inngest.createFunction(
  {
    id: "create-github-issue",
    retries: 3,
    concurrency: { key: "event.data.feedbackId", limit: 1 },
    triggers: [
      { event: feedbackCreatedEvent },
      {
        event: feedbackIntegrationIssueRequestedEvent,
        if: "event.data.target == 'github'",
      },
    ],
  },
  async ({ event, step }) => {
    const { feedbackId } = event.data;

    const found = await readFeedback(feedbackId);

    if (!found) return { skipped: "feedback_not_found" };

    // Handler-level idempotency closes the duplicate-issue footgun: any future
    // emit of `feedback/created` (backfills, admin re-triggers) will short-circuit
    // here instead of creating a second GH issue.
    if (found.issueLink) {
      // Also where a run that made the Issue and then failed ends up.
      await pushPendingStatus(feedbackId);
      return { skipped: "github_issue_already_exists" };
    }

    const gitHubLink = found.project.gitHubLink;
    if (!gitHubLink) return { skipped: "no_github_link" };

    // Auto-create only on `feedback/created`. Manual trigger
    // (`feedback/integration-issue-requested`) bypasses the auto-create switch.
    const isManualTrigger =
      event.name === "feedback/integration-issue-requested";
    if (!isManualTrigger && !gitHubLink.autoCreateIssues) {
      return { skipped: "auto_create_disabled" };
    }

    const feedback = await findAwaitedFeedback({
      event,
      step,
      feedback: found,
      readFeedback: () => readFeedback(feedbackId),
    });
    if (!feedback) return { skipped: "feedback_not_found" };
    // An Issue created by hand during the wait wins.
    if (feedback.issueLink) {
      return { skipped: "github_issue_already_exists" };
    }

    const installation = gitHubLink.gitHubInstallation;
    const octokit = await getInstallationOctokit(installation.installationId);

    // Lasting links rather than signed URLs, which stop opening after an hour.
    const screenshotUrl = feedback.screenshot
      ? buildScreenshotLink(feedback.id, "before")
      : null;
    const screenshotAfterUrl = feedback.screenshotAfter
      ? buildScreenshotLink(feedback.id, "after")
      : null;

    const dashboardUrl = buildFeedbackDashboardUrl(feedback);
    const recording = await refreshIssueRecording(feedback);

    const title = formatIssueTitle(
      {
        comment: feedback.comment,
        recordingDurationMs: feedback.recordingDurationMs,
        firstSentence: readTitleFirstSentence(feedback.transcript),
      },
      readTicketId(feedback),
    );
    // GitHub drops HTML it does not know, such as a `<Button>` in a comment.
    const body = formatIssueBody(
      escapeIssueHtml({
        id: feedback.id,
        comment: feedback.comment,
        currentState: feedback.currentState,
        pageUrl: feedback.pageUrl,
        selector: feedback.selector,
        clickX: feedback.clickX,
        clickY: feedback.clickY,
        browserName: feedback.browserName,
        browserVersion: feedback.browserVersion,
        os: feedback.os,
        viewportWidth: feedback.viewportWidth,
        viewportHeight: feedback.viewportHeight,
        screenshotUrl,
        screenshotAfterUrl,
        suggestedChanges: feedback.suggestedChanges,
        reviewerName: feedback.reviewer.name,
        metadata: feedback.metadata as Record<string, unknown> | null,
        diagnosticTrail: feedback.diagnosticTrail as DiagnosticTrail | null,
        customMetadata: feedback.customMetadata as CustomMetadata | null,
        projectId: feedback.projectId,
        dashboardUrl,
        videoId: feedback.videoId,
        videoTitle: feedback.video?.title,
        startMs: feedback.startMs,
        endMs: feedback.endMs,
        frameX: feedback.frameX,
        frameY: feedback.frameY,
        frameWidth: feedback.frameWidth,
        frameHeight: feedback.frameHeight,
        recording,
        narratedRecordingRemoved: isNarratedRecordingRemoved(feedback),
      }),
    );

    const response = await octokit.request(
      "POST /repos/{owner}/{repo}/issues",
      {
        owner: gitHubLink.repoOwner,
        repo: gitHubLink.repoName,
        title,
        body,
        labels: gitHubLink.defaultLabels,
      },
    );

    const issue = response.data as {
      number: number;
      html_url: string;
      node_id: string;
    };

    const status = FeedbackStatusEnum.parse(feedback.status);
    const mirrored = isGitHubIssueStateMirroring("open", status);
    await prisma.feedbackIssueLink.create({
      data: {
        feedbackId: feedback.id,
        projectGitHubLinkId: gitHubLink.id,
        issueNumber: issue.number,
        issueUrl: issue.html_url,
        issueState: "open",
        issueNodeId: issue.node_id,
        // A Feedback already Rejected, Resolved or Archived gets an open Issue,
        // so the link starts pending (ADR-0025).
        mirroredStatus: mirrored ? status : null,
      },
    });

    await pushPendingStatus(feedback.id);

    return { issueNumber: issue.number, issueUrl: issue.html_url };
  },
);

// The Issue may still have to follow the Status: one the Feedback had from the
// start, or one set while the Issue was being made.
function pushPendingStatus(feedbackId: string) {
  return convergeTracker(
    { feedbackId, onlyPending: true },
    gitHubTrackerAdapter(prisma),
    prismaStatusConvergence(prisma, { awaitEvents: true }),
  );
}

function readFeedback(feedbackId: string) {
  return prisma.feedback.findUnique({
    where: { id: feedbackId },
    include: {
      project: {
        include: {
          gitHubLink: {
            include: { gitHubInstallation: true },
          },
        },
      },
      reviewer: { select: { name: true } },
      video: { select: { title: true } },
      screenshot: { select: { key: true, bucket: true } },
      screenshotAfter: { select: { key: true, bucket: true } },
      recording: { select: { key: true } },
      issueLink: { select: { id: true } },
      // The title reads the stored first sentence, never the sentences.
      transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
    },
  });
}
