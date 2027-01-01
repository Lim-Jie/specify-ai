import {
  formatIssueBody,
  formatIssueTitle,
} from "../../_helpers/github/format-issue-body";
import type { CustomMetadata, DiagnosticTrail } from "@workspace/widget-core";
import { runWithLinearClient } from "./run-with-linear-client";
import { updateLinearLinkHealth } from "./update-linear-link-health";
import { getFeedbackStateId } from "./get-feedback-state-id";
import { isLinearStateTypeMirroring } from "../../_helpers/linear/state-mapping";
import { getValidLabelIds } from "./get-valid-label-ids";
import { LinearRequestError } from "./linear-request-error";
import { buildScreenshotLink } from "../../_helpers/screenshot-link";
import { buildFeedbackDashboardUrl } from "../../_helpers/build-feedback-dashboard-url";
import { findAwaitedFeedback } from "../../_helpers/find-awaited-feedback";
import { isNarratedRecordingRemoved } from "../../_helpers/is-narrated-recording-removed";
import { refreshIssueRecording } from "../refresh-issue-recording";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { linearTrackerAdapter } from "./_linear-tracker-adapter";
import {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  FeedbackStatusEnum,
  readTicketId,
  readTitleFirstSentence,
} from "@/app/_domains/feedback";
import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { rethrowDomainErrorsAsNonRetriable } from "@/server/errors/non-retriable";
import {
  feedbackCreatedEvent,
  feedbackIntegrationIssueRequestedEvent,
} from "@/server/inngest/events";

export const createLinearIssue = inngest.createFunction(
  {
    id: "create-linear-issue",
    retries: 3,
    concurrency: { key: "event.data.feedbackId", limit: 1 },
    triggers: [
      { event: feedbackCreatedEvent },
      {
        event: feedbackIntegrationIssueRequestedEvent,
        if: "event.data.target == 'linear'",
      },
    ],
  },
  async ({ event, step }) => {
    const { feedbackId } = event.data;

    const found = await readFeedback(feedbackId);

    if (!found) return { skipped: "feedback_not_found" };
    if (found.linearIssueLink) {
      // Also where a run that made the Issue and then failed ends up.
      await pushPendingStatus(feedbackId);
      return { skipped: "linear_issue_already_exists" };
    }

    const link = found.project.linearLink;
    if (!link) return { skipped: "no_linear_link" };

    // Auto-create only fires on `feedback/created`. Manual trigger
    // (`feedback/integration-issue-requested`) bypasses the auto-create switch.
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
    if (feedback.linearIssueLink) {
      return { skipped: "linear_issue_already_exists" };
    }

    const { organizationId } = link.linearInstallation;
    const status = FeedbackStatusEnum.parse(feedback.status);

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
    const description = formatIssueBody({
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
    });

    // A disconnected or refused Installation is a fact about the data, so the
    // next attempt reads the same row; a Linear outage still retries.
    const written = await runWithLinearClient(
      organizationId,
      async (client) => {
        const resolved = await getFeedbackStateId({
          client,
          organizationId,
          link,
          feedbackStatus: status,
        });
        if (!resolved) return null;

        const { valid: validLabels, droppedCount } = await getValidLabelIds({
          client,
          organizationId,
          teamId: link.teamId,
          candidateIds: link.defaultLabelIds,
        });

        const created = await client.createIssue({
          teamId: link.teamId,
          title,
          description,
          labelIds: validLabels.length > 0 ? validLabels : undefined,
          priority: link.defaultPriority,
          stateId: resolved.stateId,
        });

        const issue = await created.issue;
        if (!issue) {
          throw new LinearRequestError(
            "Linear createIssue did not return an issue.",
          );
        }

        return {
          issue,
          state: await issue.state,
          resolved,
          droppedLabels: droppedCount > 0,
        };
      },
    ).catch(async (error: unknown) => {
      await updateLinearLinkHealth({ projectLinearLinkId: link.id, error });
      return rethrowDomainErrorsAsNonRetriable(error);
    });

    if (!written) return { skipped: "no_team_states_available" };

    const { issue, state, resolved, droppedLabels } = written;
    const stateType = state?.type ?? resolved.stateType;

    const mirrored = isLinearStateTypeMirroring(stateType, status);

    const healthUpdate: { linkHealthIssue?: string | null } = {};
    if (resolved.fellBack) healthUpdate.linkHealthIssue = "stale_default_state";
    else if (droppedLabels) healthUpdate.linkHealthIssue = "stale_label";
    // The Issue exists, so what stopped earlier ones is over.
    else if (
      link.linkHealthIssue === "missing_permission" ||
      link.linkHealthIssue === "stale_team"
    ) {
      healthUpdate.linkHealthIssue = null;
    }

    await prisma.$transaction([
      prisma.feedbackLinearIssueLink.create({
        data: {
          feedbackId: feedback.id,
          projectLinearLinkId: link.id,
          issueId: issue.id,
          issueIdentifier: issue.identifier,
          issueUrl: issue.url,
          issueStateId: state?.id ?? resolved.stateId,
          issueStateType: stateType,
          // A Feedback whose state the team cannot express starts pending
          // (ADR-0025).
          mirroredStatus: mirrored ? status : null,
        },
      }),
      ...(healthUpdate.linkHealthIssue !== undefined
        ? [
            prisma.projectLinearLink.update({
              where: { id: link.id },
              data: healthUpdate,
            }),
          ]
        : []),
    ]);

    await pushPendingStatus(feedback.id);

    return { issueId: issue.id, issueIdentifier: issue.identifier };
  },
);

// The Issue may still have to follow the Status: one the Feedback had from the
// start, or one set while the Issue was being made.
function pushPendingStatus(feedbackId: string) {
  return convergeTracker(
    { feedbackId, onlyPending: true },
    linearTrackerAdapter(prisma),
    prismaStatusConvergence(prisma, { awaitEvents: true }),
  );
}

function readFeedback(feedbackId: string) {
  return prisma.feedback.findUnique({
    where: { id: feedbackId },
    include: {
      project: {
        include: {
          linearLink: { include: { linearInstallation: true } },
        },
      },
      reviewer: { select: { name: true } },
      video: { select: { title: true } },
      screenshot: { select: { key: true, bucket: true } },
      screenshotAfter: { select: { key: true, bucket: true } },
      recording: { select: { key: true } },
      linearIssueLink: { select: { id: true } },
      // The title reads the stored first sentence, never the sentences.
      transcript: { select: FEEDBACK_TITLE_TRANSCRIPT_SELECT },
    },
  });
}
