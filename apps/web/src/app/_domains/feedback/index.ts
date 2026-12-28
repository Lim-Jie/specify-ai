// Public surface of the feedback domain.
export {
  DecisionStatusEnum,
  FeedbackStatusEnum,
  OPEN_FEEDBACK_STATUSES,
  VisibleFeedbackStatusEnum,
} from "./_helpers/feedback-status";
export type { FeedbackStatus } from "./_types/feedback-status";
export { buildPageFilter } from "./_helpers/build-page-filter";
export { isTitleKept, joinFeedbackText } from "./_helpers/feedback-text";
export { FeedbackLinkUrlSchema } from "./_helpers/feedback-link-item";
export { GitHubItemUrlSchema } from "./_helpers/github-item";
export {
  readRequestType,
  REQUEST_TYPE_LABELS,
  type RequestType,
  RequestTypeEnum,
} from "./_helpers/request-type";
export {
  getSuggestedChangeName,
  MAX_SUGGESTED_CHANGES,
  readSuggestedChanges,
  type SuggestedChange,
  SuggestedChangesSchema,
} from "./_helpers/suggested-changes";
export {
  fitSuggestedChanges,
  formatSuggestedChangeLines,
  formatSuggestedChangesLeftOut,
  SUGGESTION_NOTICE,
} from "./_helpers/format-suggested-changes";
export {
  formatCustomMetadataLines,
  formatDiagnosticTrailLines,
} from "./_helpers/format-feedback-markdown";
export { fitTimeline, isShortTimelineEntry } from "./_helpers/cut-timeline";
export { toAgentFeedbackListItem } from "./_helpers/agent-feedback-serializer";
export { readAgentTranscript } from "./_helpers/read-agent-transcript";
export {
  collapseWhitespace,
  formatConsoleRepeat,
} from "./_helpers/format-diagnostic-entry";
export {
  formatTimelineLines,
  formatTimelineNotes,
  formatTimelineStep,
  formatTimelineTime,
  type TimelineClock,
  type TimelineLeftOut,
} from "./_helpers/format-timeline-lines";
export {
  mergeDiagnosticTrail,
  mergeRecordingTimeline,
  type RecordingTimeline,
  type RecordingTimelineEntry,
} from "./_helpers/merge-recording-timeline";
export {
  type CachedRecordingSteps,
  readCachedRecordingSteps,
} from "./_helpers/read-cached-recording-steps";
export {
  NARRATED_RECORDING_MAX_DURATION_SECONDS,
  RECORDING_FORMAT_VERSION_BY_FORM,
  RECORDING_MAX_DECOMPRESSED_BYTES,
} from "./_helpers/recording-format";
export {
  describeSelectionArea,
  readPageSelection,
} from "./_helpers/read-page-selection";
export {
  RECORDING_STEPS_VERSION,
  readRecordingSteps,
} from "./_helpers/read-recording-steps";
export {
  FEEDBACK_TITLE_TRANSCRIPT_SELECT,
  type FeedbackTitleOrigin,
  type FeedbackTitleSource,
  formatNarratedRecordingDuration,
  getFeedbackTitle,
  readFeedbackTitle,
  readTitleFirstSentence,
} from "./_helpers/get-feedback-title";
export {
  feedbackReferenceWhere,
  formatTicketId,
  readTicketId,
  readTicketQuery,
} from "./_helpers/ticket-id";
export {
  isRecordingEvents,
  type RecordingEvent,
} from "./_helpers/recording-events";
