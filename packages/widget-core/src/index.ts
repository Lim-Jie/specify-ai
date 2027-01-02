export { SpecifyClient, ApiError } from "./client.js";
export type { ClientOptions } from "./client.js";
export { fetchApi, REFERRER_POLICY } from "./fetch-api.js";

export type {
  WidgetConfig,
  AccessResult,
  WidgetPosition,
  FeedbackStatus,
  FeedbackComment,
  FeedbackItem,
  FeedbackReviewer,
  FeedbackListResponse,
  CreateFeedbackData,
  UpdateFeedbackData,
  RecordingDetails,
  NarratedRecordingAudioSegment,
  NarratedRecordingData,
  NarratedRecordingUpload,
  NarratedRecordingUploadOptions,
  NarratedRecordingUploadResult,
  LanguageHint,
  CreateFeedbackResponse,
  UpdateFeedbackResponse,
  ApiErrorResponse,
  FeedbackClient,
  ConsoleLevel,
  ConsoleEntry,
  NetworkEntry,
  DiagnosticTrail,
  CustomMetadata,
  CustomMetadataValue,
  SelectionGeometry,
  SuggestedChange,
  ElementSelectionGeometry,
  AreaSelectionGeometry,
} from "./types.js";

export {
  FEEDBACK_STATUSES,
  WIDGET_POSITIONS,
  STATUS_COLORS,
  DEFAULT_WIDGET_COLOR,
  DEFAULT_WIDGET_POSITION,
  DEFAULT_LABELS,
  FEEDBACK_ADDED_EVENT,
  STORAGE_KEY_TOKEN,
  URL_PARAM_ACCESS,
  DIAGNOSTICS_MAX_ENTRIES,
  DIAGNOSTICS_MAX_MESSAGE_BYTES,
  DIAGNOSTICS_REDACT_PARAMS,
  CUSTOM_METADATA_MAX_KEYS,
  CUSTOM_METADATA_MAX_KEY_LENGTH,
  CUSTOM_METADATA_MAX_VALUE_LENGTH,
} from "./constants.js";
export type { Labels } from "./constants.js";

export { createDiagnosticsRecorder } from "./diagnostics/recorder.js";
export type {
  DiagnosticEntry,
  DiagnosticsRecorder,
  DiagnosticsRecorderOptions,
} from "./diagnostics/recorder.js";
export {
  hideEscaped,
  isSecretInWords,
  isSensitiveParam,
  redactAddresses,
  redactUrl,
} from "./diagnostics/redact.js";
export {
  createAddressRedactor,
  createPageRedactor,
  joinRedactors,
  redactorOf,
  withoutPageSecrets,
} from "./diagnostics/page-redactor.js";
export type { KnownSecret, PageRedactor } from "./diagnostics/page-redactor.js";
export {
  createServerRedactor,
  holdsSecret,
  mapTexts,
  withoutSecretsInLog,
  withoutSecretsInWords,
} from "./diagnostics/server-redactor.js";

export { normalizeCustomMetadata } from "./custom-metadata.js";
export type {
  CustomMetadataWarning,
  NormalizedCustomMetadata,
} from "./custom-metadata.js";

export {
  isAccessRequested,
  readReviewerToken,
  storeReviewerToken,
  withoutAccessParam,
} from "./utils/token.js";
export { isSamePage, redactPageUrl } from "./utils/page-url.js";
export { isComposing } from "./utils/keyboard.js";
export {
  generateSelector,
  generateSelectors,
  isUniqueIn,
  nthOfTypeStep,
  readStableClasses,
  readStableId,
  resolveElement,
} from "./utils/selector.js";
export type { SelectorStrategies } from "./utils/selector.js";
export { captureElementContext } from "./utils/element-context.js";
export {
  hidePageSecrets,
  readAttributeWithoutSecret,
  readPageRedactor,
  readPageSecrets,
  watchPageAddress,
} from "./utils/page-secrets.js";
export {
  BLOCK_ATTRIBUTE,
  FIELDS,
  hasPrivateName,
  holdsPrivateText,
  isInField,
  isMasked,
  MASK_ATTRIBUTE,
  MASKED,
  PICKERS,
  TEXT_FIELDS,
} from "./utils/private-text.js";
export type { ElementContext } from "./utils/element-context.js";
export { getBrowserInfo } from "./utils/browser.js";
export { splitComment } from "./utils/comment-parts.js";
export { cutText } from "./utils/cut-text.js";
export { changeWords, isColour } from "./utils/change-words.js";
export { inkOn } from "./utils/ink-on.js";
export type { ChangeWords } from "./utils/change-words.js";
export { framePicture } from "./utils/frame-picture.js";
export type { PictureBox, PictureSize } from "./utils/frame-picture.js";
