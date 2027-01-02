import { rethrowDomainErrorsAsNonRetriable } from "@/server/errors/non-retriable";
import { JiraIssueConfigurationError } from "./jira-errors";
import {
  formatIssueAdf,
  formatJiraSummary,
} from "../../_helpers/jira/format-issue-adf";
import {
  createJiraIssue as createIssue,
  fetchJiraIssueStatus,
} from "./jira-rest-client";
import { isJiraStatusCategoryMirroring } from "../../_helpers/jira/transition-mapping";
import { getJiraAuthorization } from "./token-access";
import { buildScreenshotLink } from "../../_helpers/screenshot-link";
import { createJiraIssueScreenshot } from "./create-jira-issue-screenshot";
import { buildFeedbackDashboardUrl } from "../../_helpers/build-feedback-dashboard-url";
import { findAwaitedFeedback } from "../../_helpers/find-awaited-feedback";
import { isNarratedRecordingRemoved } from "../../_helpers/is-narrated-recording-removed";
import { refreshIssueRecording } from "../refresh-issue-recording";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { jiraTrackerAdapter } from "./_jira-tracker-adapter";
import {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  FeedbackStatusEnum,
  readTicketId,
  readTitleFirstSentence,
} from "@/app/_domains/feedback";
import type { CustomMetadata, DiagnosticTrail } from "@workspace/widget-core";
import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import {
  feedbackCreatedEvent,
  feedbackIntegrationIssueRequestedEvent,
} from "@/server/inngest/events";

export const createJiraIssue = inngest.createFunction(
  {
    id: "create-jira-issue",
    retries: 3,
    concurrency: { key: "event.data.feedbackId", limit: 1 },
    triggers: [
      { event: feedbackCreatedEvent },
      {
        event: feedbackIntegrationIssueRequestedEvent,
        if: "event.data.target == 'jira'",
      },
    ],
  },
  async ({ event, step }) => {
    const { feedbackId } = event.data;

    const found = await readFeedback(feedbackId);

    if (!found) return { skipped: "feedback_not_found" };

    // Handler-level idempotency: any re-emit of `feedback/created` (backfills,
    // admin re-triggers) short-circuits instead of creating a second issue.
    if (found.jiraIssueLink) {
      // Also where a run that made the Issue and then failed ends up.
      await pushPendingStatus(feedbackId);
      return { skipped: "jira_issue_already_exists" };
    }

    const link = found.project.jiraLink;
    if (!link) return { skipped: "no_jira_link" };

    // Auto-create only gates `feedback/created`. Manual export
    // (`feedback/integration-issue-requested`) bypasses the switch.
    const isManualTrigger =
      event.name === "feedback/integration-issue-requested";
    if (!isManualTrigger && !link.autoCreateIssues) {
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
    if (feedback.jiraIssueLink) {
      return { skipped: "jira_issue_already_exists" };
    }

    const installation = link.jiraInstallation;
    // A disconnected or refused Installation is a fact about the data, so the
    // next attempt reads the same row; an Atlassian outage still retries.
    const authorization = await getJiraAuthorization(
      installation.organizationId,
    ).catch(rethrowDomainErrorsAsNonRetriable);

    // Lasting links rather than signed URLs, which stop opening after an hour.
    const screenshotUrl = feedback.screenshot
      ? buildScreenshotLink(feedback.id, "before")
      : null;
    const screenshotAfterUrl = feedback.screenshotAfter
      ? buildScreenshotLink(feedback.id, "after")
      : null;

    const recording = await refreshIssueRecording(feedback);

    const description = formatIssueAdf({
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
      dashboardUrl: buildFeedbackDashboardUrl(feedback),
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
    });

    // A step, so a retry after a failure below reuses the issue instead of
    // creating a second one. An error loses its class on the way out of a step,
    // so a refused configuration leaves as a result.
    const created = await step.run("create-issue", async () => {
      try {
        const issue = await createIssue(authorization, installation.cloudId, {
          jiraProjectId: link.jiraProjectId,
          issueTypeId: link.issueTypeId,
          summary: formatJiraSummary(
            {
              comment: feedback.comment,
              recordingDurationMs: feedback.recordingDurationMs,
              firstSentence: readTitleFirstSentence(feedback.transcript),
            },
            readTicketId(feedback),
          ),
          description,
          labels: link.defaultLabels,
        });
        return { issue };
      } catch (error) {
        if (error instanceof JiraIssueConfigurationError) {
          return { rejectedFor: error.reason };
        }
        throw error;
      }
    });

    // Configuration drift can't be retried away. Mark the link so the settings
    // UI can surface it rather than letting the failure die in the retry queue.
    if ("rejectedFor" in created) {
      const reason = created.rejectedFor;
      await prisma.projectJiraLink.update({
        where: { id: link.id },
        data: { linkHealthIssue: reason },
      });
      return { skipped: "jira_configuration_rejected", reason };
    }

    const { issue } = created;
    const current = await fetchJiraIssueStatus(
      authorization,
      installation.cloudId,
      issue.id,
    );
    // Null is an issue this account may not see. It was made just now, so it is
    // taken as not started.
    const statusCategory = current?.statusCategory ?? "new";

    const status = FeedbackStatusEnum.parse(feedback.status);
    const mirrored = isJiraStatusCategoryMirroring(statusCategory, status);
    await prisma.feedbackJiraIssueLink.create({
      data: {
        feedbackId: feedback.id,
        projectJiraLinkId: link.id,
        issueId: issue.id,
        issueKey: issue.key,
        issueUrl: `${installation.siteUrl}/browse/${issue.key}`,
        issueStatusCategory: statusCategory,
        // A Feedback already Rejected, Resolved or Archived gets an open issue,
        // so the link starts pending (ADR-0025).
        mirroredStatus: mirrored ? status : null,
      },
    });

    // After the link is stored, so a failed upload can never create the issue
    // twice. The description links to the pictures either way.
    for (const screenshot of [feedback.screenshot, feedback.screenshotAfter]) {
      await createJiraIssueScreenshot({
        authorization,
        cloudId: installation.cloudId,
        issueId: issue.id,
        screenshot,
      });
    }

    await pushPendingStatus(feedback.id);

    return { issueId: issue.id, issueKey: issue.key };
  },
);

// The Issue may still have to follow the Status: one the Feedback had from the
// start, or one set while the Issue was being made.
function pushPendingStatus(feedbackId: string) {
  return convergeTracker(
    { feedbackId, onlyPending: true },
    jiraTrackerAdapter(prisma),
    prismaStatusConvergence(prisma, { awaitEvents: true }),
  );
}

function readFeedback(feedbackId: string) {
  return prisma.feedback.findUnique({
    where: { id: feedbackId },
    include: {
      project: {
        include: {
          jiraLink: { include: { jiraInstallation: true } },
        },
      },
      reviewer: { select: { name: true } },
      video: { select: { title: true } },
      screenshot: { select: { key: true, filename: true, mimeType: true } },
      screenshotAfter: {
        select: { key: true, filename: true, mimeType: true },
      },
      recording: { select: { key: true } },
      jiraIssueLink: { select: { id: true } },
      // The title reads the stored first sentence, never the sentences.
      transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
    },
  });
}
