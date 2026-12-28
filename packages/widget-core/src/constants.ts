import type { FeedbackStatus, WidgetPosition } from "./types.js";

export const FEEDBACK_STATUSES: FeedbackStatus[] = [
  "new",
  "approved",
  "partially_approved",
  "rejected",
  "in_progress",
  "resolved",
  "closed",
];

export const WIDGET_POSITIONS: WidgetPosition[] = [
  "bottom-right",
  "bottom-left",
  "top-right",
  "top-left",
  "middle-right",
  "middle-left",
];

export const STATUS_COLORS: Record<FeedbackStatus, string> = {
  new: "#ef4444",
  approved: "#0d9488",
  partially_approved: "#8b5cf6",
  // Not red, which is New here: the two would be the same dot in the list.
  rejected: "#e000c6",
  in_progress: "#f59e0b",
  resolved: "#22c55e",
  closed: "#6b7280",
};

export const DEFAULT_WIDGET_COLOR = "#02527E";
export const DEFAULT_WIDGET_POSITION: WidgetPosition = "bottom-right";

/**
 * Dispatched on `window` by whatever else adds Feedback to the Project from this
 * page. The Widget then loads its list and pins again.
 */
export const FEEDBACK_ADDED_EVENT = "specify:feedback-added";

export type Labels = {
  submitButton: string;
  cancelButton: string;
  textareaPlaceholder: string;
  // Unused by the Widget, kept so existing `labels` objects still type-check.
  successMessage: string;
  // Accessible name of the pin popover's close control.
  closeButton: string;
  retryButton: string;
  errorMessage: string;
  deleteConfirm: string;
  commentPlaceholder: string;
  commentButton: string;
  commentDeleted: string;
  commentNotice: string;
  deleteButton: string;
  editButton: string;
  saveButton: string;
  showResolved: string;
  hideResolved: string;
  feedbackListTitle: string;
  emptyList: string;
  startFeedback: string;
  exitFeedbackMode: string;
  showFeedbackList: string;
  hideFeedbackList: string;
  previousPage: string;
  nextPage: string;
  // The status of a Feedback, beside its dot.
  statusNew: string;
  statusApproved: string;
  statusPartiallyApproved: string;
  statusRejected: string;
  statusInProgress: string;
  statusResolved: string;
  statusArchived: string;
  // Over the two halves of a card in the Feedback list, and on its pictures.
  beforeChange: string;
  afterChange: string;
  noPicture: string;
  // Receives `beforeChange` or `afterChange`, or nothing for a lone picture.
  enlargePicture: (which: string) => string;
  // Receives the first and last position shown, and how many there are.
  listRange: (from: number, to: number, total: number) => string;
  showMarkers: string;
  hideMarkers: string;
  // Follows the cursor in feedback mode, naming both ways to make a Selection.
  annotationHint: string;
  // Text of the link to the dashboard shown when the Project has branding.
  brandingLink: string;
  // Receives the excerpt of the Feedback comment the pin stands for.
  pinAriaLabel: (commentExcerpt: string) => string;
  // Shown in the comment form when a Recording will be attached. Receives its
  // duration in whole seconds, at least 1.
  recordingIncluded: (seconds: number) => string;

  // Narrated Recording. Entry and the card before the start.
  narratedStart: string;
  narratedConsent: string;
  // Receives the maximum duration in whole minutes, at least 1.
  narratedLimits: (maxMinutes: number) => string;
  narratedStartButton: string;
  narratedMicrophonePromptTitle: string;
  narratedMicrophonePrompt: string;
  // Narrated Recording. The pill shown while recording.
  narratedStatus: string;
  narratedStop: string;
  narratedDiscard: string;
  narratedDiscardConfirm: string;
  // Receives the whole seconds left before the maximum duration.
  narratedTimeLeft: (seconds: number) => string;
  narratedResumed: string;
  narratedMicrophonePaused: string;
  // Narrated Recording. The card after the stop, while sending and after.
  narratedReadyTitle: string;
  narratedStoppedTitle: string;
  narratedUnsentTitle: string;
  narratedStoppedAtLimit: string;
  narratedStoppedOnPageLoad: string;
  // Formats a duration in whole seconds; its result feeds `narratedFallbackTitle`.
  narratedDuration: (seconds: number) => string;
  // Names a Feedback without a note in the Widget's list. Receives the
  // duration as formatted by `narratedDuration`.
  narratedFallbackTitle: (duration: string) => string;
  narratedNotePlaceholder: string;
  narratedSendButton: string;
  narratedSendCapturedButton: string;
  narratedDiscardButton: string;
  narratedRecordAgain: string;
  // Receives the upload progress as a whole percentage, 0 to 100.
  narratedSending: (percent: number) => string;
  narratedKeepPageOpen: string;
  narratedSent: string;
  narratedSendFailedTitle: string;
  narratedKeptLocally: string;
  narratedPlanRefused: string;
  // Narrated Recording. The microphone refused, or recording unavailable.
  narratedMicrophoneRefusedTitle: string;
  narratedMicrophoneRefused: string;
  narratedUnavailableTitle: string;
  narratedUnavailable: string;
  narratedCommentInstead: string;
  // The box where a Reviewer types their PIN.
  accessTitle: string;
  accessHint: string;
  accessField: string;
  accessRefused: string;
  accessPaused: (minutes: number) => string;
  // The site or the Project does not take a PIN at all.
  accessUnavailable: string;
  accessFailed: string;
};

function formatNarratedDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} s`;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

export const DEFAULT_LABELS: Labels = {
  submitButton: "Submit",
  cancelButton: "Cancel",
  textareaPlaceholder: "Describe the issue...",
  successMessage: "Feedback sent",
  closeButton: "Close",
  retryButton: "Retry",
  errorMessage: "Something went wrong",
  deleteConfirm: "Delete this feedback?",
  commentPlaceholder: "Add a comment",
  commentButton: "Comment",
  commentDeleted: "Comment deleted.",
  commentNotice: "Everyone on this item sees all comments.",
  deleteButton: "Delete",
  editButton: "Edit",
  saveButton: "Save",
  showResolved: "Show resolved",
  hideResolved: "Hide resolved",
  feedbackListTitle: "Feedback",
  emptyList: "No feedback on this page",
  startFeedback: "Start feedback",
  exitFeedbackMode: "Exit feedback mode",
  showFeedbackList: "Show feedback list",
  hideFeedbackList: "Hide feedback list",
  previousPage: "Previous",
  nextPage: "Next",
  statusNew: "New",
  statusApproved: "Approved",
  statusPartiallyApproved: "Partially approved",
  statusRejected: "Rejected",
  statusInProgress: "In progress",
  statusResolved: "Resolved",
  statusArchived: "Archived",
  listRange: (from, to, total) => `${from} to ${to} of ${total}`,
  beforeChange: "Before",
  afterChange: "After",
  noPicture: "No picture",
  enlargePicture: (which) =>
    which ? `Enlarge the picture: ${which}` : "Enlarge the picture",
  showMarkers: "Show markers",
  hideMarkers: "Hide markers",
  annotationHint: "Click an element, or drag to select an area.",
  brandingLink: "Powered by Specify",
  pinAriaLabel: (commentExcerpt) => `Feedback: ${commentExcerpt}`,
  // A warm buffer holds 30 to 60 seconds; a shorter one states its real length.
  recordingIncluded: (seconds) =>
    seconds >= 30
      ? "Includes the last minute on this page."
      : `Includes the last ${seconds === 1 ? "second" : `${seconds} seconds`} on this page.`,
  narratedStart: "Record with your voice",
  narratedConsent:
    "The page as displayed and your voice are recorded and sent to the team. What you type in fields is never captured.",
  narratedLimits: (maxMinutes) =>
    `Up to ${maxMinutes === 1 ? "1 minute" : `${maxMinutes} minutes`}. You can discard it before sending.`,
  narratedStartButton: "Start recording",
  narratedMicrophonePromptTitle: "Allow the microphone",
  narratedMicrophonePrompt:
    "Your browser is asking. A recording needs your voice.",
  narratedStatus: "Recording the page and your voice",
  narratedStop: "Stop recording",
  narratedDiscard: "Discard recording",
  narratedDiscardConfirm: "Discard?",
  narratedTimeLeft: (seconds) => `${seconds} s left`,
  narratedResumed: "Recording resumed.",
  narratedMicrophonePaused:
    "Microphone paused. Answer your browser to continue.",
  narratedReadyTitle: "Recording ready",
  narratedStoppedTitle: "Recording stopped",
  narratedUnsentTitle: "A recording was not sent",
  narratedStoppedAtLimit: "It stopped at the limit.",
  narratedStoppedOnPageLoad:
    "It stopped when the page changed and could not continue.",
  narratedDuration: formatNarratedDuration,
  narratedFallbackTitle: (duration) => `Recording, ${duration}`,
  narratedNotePlaceholder: "Add a note (optional)",
  narratedSendButton: "Send",
  narratedSendCapturedButton: "Send what was captured",
  narratedDiscardButton: "Discard",
  narratedRecordAgain: "Record again",
  narratedSending: (percent) => `Sending recording, ${percent}%`,
  narratedKeepPageOpen: "Keep this page open until it is sent.",
  narratedSent: "Recording sent.",
  narratedSendFailedTitle: "The recording could not be sent",
  narratedKeptLocally: "It is kept on this device for 24 hours.",
  narratedPlanRefused: "This site can no longer receive recordings.",
  narratedMicrophoneRefusedTitle: "The microphone is off",
  narratedMicrophoneRefused:
    "A recording needs your voice. Allow the microphone for this site in your browser, or leave a written comment.",
  narratedUnavailableTitle: "Recording is unavailable here",
  narratedUnavailable:
    "This site does not allow the microphone. You can leave a written comment.",
  narratedCommentInstead: "Comment on an element",
  accessTitle: "Enter your PIN",
  accessHint: "The 4 characters you were sent.",
  accessField: "PIN",
  accessRefused: "That PIN did not work. Try again.",
  accessPaused: (minutes) =>
    `Too many wrong PINs. Try again in ${minutes === 1 ? "1 minute" : `${minutes} minutes`}.`,
  accessUnavailable:
    "Comments are not available on this site. Ask the person who sent you the PIN.",
  accessFailed: "The PIN could not be checked. Try again.",
};

export const STORAGE_KEY_TOKEN = "specify_reviewer_token";
/** An address that carries it, with no value, asks for a PIN. */
export const URL_PARAM_ACCESS = "specify";

// Diagnostic Trail (console + network capture) bounds and redaction denylist.
// Independent ring per stream; oldest entries drop once full.
export const DIAGNOSTICS_MAX_ENTRIES = 50;
export const DIAGNOSTICS_MAX_MESSAGE_BYTES = 2048;

// Param names whose *values* are redacted from captured network URLs and from
// page addresses. Compared lowercased and without punctuation, so `token_hash`
// and `tokenHash` match here (see `isSensitiveParam`).
export const DIAGNOSTICS_REDACT_PARAMS = [
  "tokenhash",
  // The one-time code of a Firebase link.
  "oobcode",
  "otp",
  "passwd",
  "pwd",
  "auth",
  "authorization",
  "bearer",
  "sessionid",
  "jsessionid",
  "sid",
  "signature",
  "sig",
  "email",
];
// As in `reset_token` or `new_password`. Not a name that only contains one,
// such as `tokenCount`.
export const DIAGNOSTICS_REDACT_ENDINGS = [
  "token",
  "secret",
  "password",
  "apikey",
  "jwt",
];
// Names of a secret, as OAuth's `code`, that sites also give to something
// harmless, as in `?code=A1` or `?key=about-us`. The value decides, so two
// products stay two pages. `code` is no ending: `postcode` has it too.
export const DIAGNOSTICS_REDACT_BY_VALUE_PARAMS = [
  "code",
  "session",
  "invite",
  "invitation",
];
export const DIAGNOSTICS_REDACT_BY_VALUE_ENDINGS = ["key", "ticket"];
// What the path of a one-time link calls it, as in `/invite/<secret>` or
// `/reset/<user>/<secret>`. Compared like the names above, and the value decides
// here too: `/reset/done` is a page of its own.
export const REDACT_PATH_NAME =
  /(?:token|password|apikey|(?:client|shared|webhook)secret|recovery|verify|verification|confirm|confirmation|activate|activation|invites?|invitations?|magiclink|unsubscribe|[^p]reset)$|^(?:(?:app|otp)?reset|recover|(?:confirm|verify|activate)(?:email|account)|invitelink)$/;
// These only right before the secret: further on they name a part of the site,
// as in `/auth/users/<id>`.
export const REDACT_PATH_NAME_BEFORE =
  /^(?:accept|auth|join|(?:email|magic)?login|magic|otp|secret|signin)$/;

/** Custom metadata keeps at most 50 keys; later keys are dropped in declared order. */
export const CUSTOM_METADATA_MAX_KEYS = 50;
/** Custom metadata keys longer than 40 characters are truncated. */
export const CUSTOM_METADATA_MAX_KEY_LENGTH = 40;
/** Custom metadata string values longer than 500 characters are truncated. */
export const CUSTOM_METADATA_MAX_VALUE_LENGTH = 500;
