import { inngest } from "@/server/inngest";
import { createInngestHandlers } from "@/server/inngest/create-inngest-handlers";
import { addContactToSegment } from "@/app/_domains/user/_services/add-contact-to-segment.inngest";
import { createGitHubIssue } from "@/app/_domains/integration/_services/github/create-github-issue.inngest";
import { checkJiraIssues } from "@/app/_domains/integration/_services/jira/check-jira-issues.inngest";
import { convergePendingJiraIssues } from "@/app/_domains/integration/_services/jira/converge-pending-jira-issues.inngest";
import { createJiraIssue } from "@/app/_domains/integration/_services/jira/create-jira-issue.inngest";
import { createLinearIssue } from "@/app/_domains/integration/_services/linear/create-linear-issue.inngest";
import { handleJiraOAuthRevoked } from "@/app/_domains/integration/_services/jira/handle-jira-oauth-revoked.inngest";
import { handleTrelloOAuthRevoked } from "@/app/_domains/integration/_services/trello/handle-trello-oauth-revoked.inngest";
import { requestTrelloCard } from "@/app/_domains/integration/_services/trello/request-trello-card.inngest";
import { convergeTrelloInstallation } from "@/app/_domains/integration/_services/trello/converge-trello-installation.inngest";
import { createTrelloCard } from "@/app/_domains/integration/_services/trello/create-trello-card.inngest";
import { refreshTrelloCardRecording } from "@/app/_domains/integration/_services/trello/refresh-trello-card-recording.inngest";
import { handleLinearOAuthRevoked } from "@/app/_domains/integration/_services/linear/handle-linear-oauth-revoked.inngest";
import { renewLinearTokens } from "@/app/_domains/integration/_services/linear/renew-linear-tokens.inngest";
import { requestLinearIssueChecks } from "@/app/_domains/integration/_services/linear/request-linear-issue-checks.inngest";
import { checkLinearIssues } from "@/app/_domains/integration/_services/linear/check-linear-issues.inngest";
import { convergeLinearInstallation } from "@/app/_domains/integration/_services/linear/converge-linear-installation.inngest";
import { notifySlackFeedbackCreated } from "@/app/_domains/integration/_services/slack/notify-slack-feedback-created.inngest";
import { refreshJiraInstallationWebhooks } from "@/app/_domains/integration/_services/jira/refresh-jira-installation-webhooks.inngest";
import { refreshJiraWebhooks } from "@/app/_domains/integration/_services/jira/refresh-jira-webhooks.inngest";
import { scanTestimonialRequests } from "@/app/_domains/testimonial/_services/scan-testimonial-requests.inngest";
import { sendTestimonialRequestSequence } from "@/app/_domains/testimonial/_services/send-testimonial-request-sequence.inngest";
import { processNarratedRecording } from "@/app/_domains/feedback/_services/process-narrated-recording.inngest";
import { resendFeedbackCreatedEvents } from "@/app/_domains/feedback/_services/resend-feedback-created-events.inngest";
import { notifyNarratedRecordingLimitReached } from "@/app/_domains/subscription/_services/notify-narrated-recording-limit-reached.inngest";
import { reapAbandonedVideoUploads } from "@/app/_domains/video/_services/reap-abandoned-video-uploads.inngest";
import { sendWelcomeEmail } from "@/app/_domains/user/_services/send-welcome-email.inngest";
import { syncFeedbackStatusToGitHub } from "@/app/_domains/integration/_services/github/sync-feedback-status-to-github.inngest";
import { syncFeedbackStatusToJira } from "@/app/_domains/integration/_services/jira/sync-feedback-status-to-jira.inngest";
import { syncFeedbackStatusToTrello } from "@/app/_domains/integration/_services/trello/sync-feedback-status-to-trello.inngest";
import { syncTrelloCardStatus } from "@/app/_domains/integration/_services/trello/sync-trello-card-status.inngest";
import { requestTrelloBoardSyncs } from "@/app/_domains/integration/_services/trello/request-trello-board-syncs.inngest";
import { syncTrelloBoards } from "@/app/_domains/integration/_services/trello/sync-trello-boards.inngest";
import { syncFeedbackStatusToLinear } from "@/app/_domains/integration/_services/linear/sync-feedback-status-to-linear.inngest";
import { syncGitHubIssueStatus } from "@/app/_domains/integration/_services/github/sync-github-issue-status.inngest";
import { syncJiraIssueStatus } from "@/app/_domains/integration/_services/jira/sync-jira-issue-status.inngest";
import { syncLinearIssueStatus } from "@/app/_domains/integration/_services/linear/sync-linear-issue-status.inngest";
import { updateSlackFeedbackMessage } from "@/app/_domains/integration/_services/slack/update-slack-feedback-message.inngest";
import { publishFeedbackCreated } from "@/app/_domains/webhooks/_services/publish-feedback-created.inngest";
import { publishFeedbackStatusChanged } from "@/app/_domains/webhooks/_services/publish-feedback-status-changed.inngest";
import { deliverWebhookDelivery } from "@/app/_domains/webhooks/_services/deliver-webhook-delivery.inngest";
import { purgeExpiredWebhookDeliveries } from "@/app/_domains/webhooks/_services/purge-expired-webhook-deliveries.inngest";
import { notifyWebhookEndpointDeliveryFailed } from "@/app/_domains/webhooks/_services/notify-webhook-endpoint-delivery-failed.inngest";
import { notifyWebhookEndpointDisabled } from "@/app/_domains/webhooks/_services/notify-webhook-endpoint-disabled.inngest";
import { requestStatusChangeEmail } from "@/app/_domains/status-email/_services/request-status-change-email.inngest";
import { requestPendingStatusEmails } from "@/app/_domains/status-email/_services/request-pending-status-emails.inngest";
import { notifyStatusChange } from "@/app/_domains/status-email/_services/notify-status-change.inngest";
import { withBodyLimit } from "@/server/http/with-body-limit";

// Required by v4 checkpointing: client maxRuntime ("50s") must sit below this.
export const maxDuration = 60;

// Twice the 4 MiB that Inngest itself puts in one request to an app.
const INNGEST_BODY_MAX_BYTES = 8 * 1024 * 1024;

const handlers = createInngestHandlers({
  client: inngest,
  functions: [
    createGitHubIssue,
    syncGitHubIssueStatus,
    syncFeedbackStatusToGitHub,
    createLinearIssue,
    syncLinearIssueStatus,
    syncFeedbackStatusToLinear,
    handleLinearOAuthRevoked,
    renewLinearTokens,
    requestLinearIssueChecks,
    checkLinearIssues,
    convergeLinearInstallation,
    createJiraIssue,
    syncJiraIssueStatus,
    checkJiraIssues,
    convergePendingJiraIssues,
    syncFeedbackStatusToJira,
    syncFeedbackStatusToTrello,
    syncTrelloCardStatus,
    requestTrelloBoardSyncs,
    syncTrelloBoards,
    convergeTrelloInstallation,
    handleJiraOAuthRevoked,
    refreshJiraWebhooks,
    refreshJiraInstallationWebhooks,
    handleTrelloOAuthRevoked,
    requestTrelloCard,
    createTrelloCard,
    refreshTrelloCardRecording,
    sendWelcomeEmail,
    addContactToSegment,
    scanTestimonialRequests,
    sendTestimonialRequestSequence,
    notifySlackFeedbackCreated,
    updateSlackFeedbackMessage,
    reapAbandonedVideoUploads,
    processNarratedRecording,
    resendFeedbackCreatedEvents,
    notifyNarratedRecordingLimitReached,
    publishFeedbackCreated,
    publishFeedbackStatusChanged,
    deliverWebhookDelivery,
    purgeExpiredWebhookDeliveries,
    notifyWebhookEndpointDeliveryFailed,
    notifyWebhookEndpointDisabled,
    requestStatusChangeEmail,
    notifyStatusChange,
    requestPendingStatusEmails,
  ],
});

export const GET = handlers.GET;
export const POST = withBodyLimit(handlers.POST, INNGEST_BODY_MAX_BYTES);
export const PUT = withBodyLimit(handlers.PUT, INNGEST_BODY_MAX_BYTES);
