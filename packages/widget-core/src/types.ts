export type WidgetPosition =
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left"
  | "middle-right"
  | "middle-left";

export type FeedbackStatus =
  | "new"
  | "approved"
  | "partially_approved"
  | "rejected"
  | "in_progress"
  | "resolved"
  | "closed";

export type WidgetConfig = {
  enabled: boolean;
  branding: boolean;
  /**
   * Whether the narrated Recording is offered. Absent from a server older than
   * the feature, which means not offered.
   */
  narratedRecordingOffered?: boolean;
  /** The longest narrated Recording the server takes, in seconds. */
  narratedRecordingMaxDurationSeconds?: number;
};

/** What came of a PIN. */
export type AccessResult =
  | { outcome: "opened"; reviewerToken: string }
  | { outcome: "refused" }
  /** Too many wrong PINs in the Project. */
  | { outcome: "paused"; retryAfterSeconds: number }
  /** The Project takes no PIN from this site. */
  | { outcome: "unavailable" }
  | { outcome: "failed" };

export type FeedbackReviewer = {
  id: string;
  name: string;
};

export type FeedbackItem = {
  id: string;
  /** The short ID the team uses, such as `ACM-12`. Absent from an older server. */
  ticketId?: string;
  status: FeedbackStatus;
  comment: string;
  pageUrl: string;
  clickX: number | null;
  clickY: number | null;
  selector: string | null;
  screenshotUrl: string | null;
  reviewer: FeedbackReviewer;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
  /**
   * The narrated Recording this Feedback is about, which then has no Selection.
   * `null` or absent for any other Feedback, and from a server older than it.
   */
  narratedRecording?: { durationMs: number } | null;
  /**
   * How it is now, in a sentence, where the comment says how it should be.
   * Written by the voice assistant, `null` or absent on a typed Feedback.
   */
  currentState?: string | null;
  /** What the voice assistant tried and the Reviewer liked. */
  suggestedChanges?: SuggestedChange[] | null;
  /** The page with those changes, while `screenshotUrl` shows it before. */
  screenshotAfterUrl?: string | null;
};

/** A comment on a Feedback, as the Widget shows it. */
export type FeedbackComment = {
  id: string;
  /** The author's name, never an email, with ` · Team` after a Member's. */
  author: string;
  /** Who wrote it: the team in the dashboard, or a client. */
  side: "team" | "client";
  /** Null once deleted: a marker keeps its place. */
  body: string | null;
  /** Written by the Reviewer of the token, so it may be deleted. */
  mine: boolean;
  createdAt: string;
};

export type FeedbackListResponse = {
  feedback: FeedbackItem[];
};

export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug";

export type ConsoleEntry = {
  level: ConsoleLevel;
  message: string;
  timestamp: number;
  /** How many consecutive identical messages this entry stands for. */
  count?: number;
};

export type NetworkEntry = {
  method: string;
  url: string;
  status: number;
  duration: number;
  timestamp: number;
};

export type DiagnosticTrail = {
  console: ConsoleEntry[];
  network: NetworkEntry[];
  /** Entries left out of each stream to keep the Trail within its budget. */
  leftOut?: { console: number; network: number };
};

export type CustomMetadataValue = string | number | boolean | null;

// Flat key/value pairs the host site declares; see normalizeCustomMetadata for
// the limits the Widget and the server both apply.
export type CustomMetadata = Record<string, CustomMetadataValue>;

type ViewportRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** The clicked element's box and the click point inside it. */
export type ElementSelectionGeometry = {
  viewport: { width: number; height: number };
  element: ViewportRect;
  click: { x: number; y: number };
};

/** The rectangle the Reviewer dragged; its container is kept in the element fields. */
export type AreaSelectionGeometry = {
  viewport: { width: number; height: number };
  area: ViewportRect;
};

/**
 * Where the Selection sat in the Reviewer's viewport when they made it, in
 * viewport CSS pixels. Stored under the `selection` key of the Feedback
 * metadata so the inbox can draw the Selection frame over the Screenshot.
 * The form is told apart by its content: `element` and `click`, or `area`.
 */
export type SelectionGeometry =
  | ElementSelectionGeometry
  | AreaSelectionGeometry;

/**
 * One thing that was tried on a copy of the page and that the Reviewer liked.
 * A recommendation with its exact values, never an order.
 */
export type SuggestedChange = {
  kind: "style" | "text" | "move" | "hide" | "add";
  /**
   * A CSS selector of the element on the live page, or with `basedOn`, on the
   * page as that earlier suggestion would make it.
   */
  selector: string;
  /** A short human label, such as `link "About"`. */
  label: string;
  /** The CSS property of a `style` change, null for the others. */
  property: string | null;
  /** Null for something that was not there. */
  before: string | null;
  /**
   * The HTML of the element for an `add`. An empty tag with `data-moved-from`
   * stands for the element of the page with that selector, which moves there.
   */
  after: string;
  /** A `style` value as it was given, where `after` is what it comes to. */
  written?: string;
  /** Where an `add` or a `move` puts the element. */
  place?: { selector: string; side: "after" | "first_in" };
  /** The Feedback whose suggestion put there what this one is about. */
  basedOn?: string;
};

export type CreateFeedbackData = {
  comment: string;
  pageUrl: string;
  selector?: string;
  clickX?: number;
  clickY?: number;
  browserName?: string;
  browserVersion?: string;
  os?: string;
  viewportWidth?: number;
  viewportHeight?: number;
  metadata?: Record<string, unknown>;
  diagnosticTrail?: DiagnosticTrail;
  customMetadata?: CustomMetadata;
  /** Declares that a Recording upload follows the creation. */
  recordingFollows?: boolean;
  /** Declares that a Screenshot upload follows the creation. */
  screenshotFollows?: boolean;
  /** How it is now, in a sentence of at most 1,000 characters. */
  currentState?: string;
  /** At most 40. Shown to the team beside the page before and after them. */
  suggestedChanges?: SuggestedChange[];
};

/** What travels with a Recording file, beside the gzip body itself. */
export type RecordingDetails = {
  durationMs: number;
  /** The replay format version the Widget wrote the events in. */
  formatVersion: number;
};

/** One audio segment of a narrated Recording, described beside its bytes. */
export type NarratedRecordingAudioSegment = {
  /** As `MediaRecorder` reported it, codecs included. */
  contentType: string;
  /** On the Recording's clock: wall-clock milliseconds, as its events. */
  startedAt: number;
  durationMs: number;
};

/** What the Reviewer's browser says about the language they speak. */
export type LanguageHint = {
  languages: string[];
  documentLang?: string;
};

/** The Feedback data of a narrated Recording upload, sent as its `data` part. */
export type NarratedRecordingData = {
  /** The written note, empty or absent when the Reviewer only spoke. */
  comment?: string;
  /** The page where the Recording started. */
  pageUrl: string;
  browserName?: string;
  browserVersion?: string;
  os?: string;
  viewportWidth?: number;
  viewportHeight?: number;
  metadata?: Record<string, unknown>;
  diagnosticTrail?: DiagnosticTrail;
  customMetadata?: CustomMetadata;
  durationMs: number;
  /** The events format version the Widget wrote the events in. */
  formatVersion: number;
  languageHint?: LanguageHint;
  /** In the order of `NarratedRecordingUpload.audio`. */
  audioSegments: NarratedRecordingAudioSegment[];
};

export type NarratedRecordingUpload = {
  /** Generated when the Recording started; a retry sends the same one. */
  recordingId: string;
  data: NarratedRecordingData;
  /** The gzipped events file. */
  events: Blob;
  /** One Blob per audio segment, in the order of `data.audioSegments`. */
  audio: Blob[];
};

export type NarratedRecordingUploadOptions = {
  /**
   * Called with the share of the body sent so far, from 0 to 1, or once with
   * null when that cannot be told.
   */
  onProgress?: (fraction: number | null) => void;
};

/**
 * How a narrated Recording upload ended. The Plan refusal is final, any other
 * failure (a network error included) may be retried with the same identifier.
 */
export type NarratedRecordingUploadResult =
  | { outcome: "sent"; feedback: CreateFeedbackResponse }
  | { outcome: "plan-refused" }
  | { outcome: "failed"; status: number };

export type UpdateFeedbackData = {
  comment: string;
};

export type CreateFeedbackResponse = FeedbackItem;

export type UpdateFeedbackResponse = {
  id: string;
  comment: string;
  updatedAt: string;
};

export type ApiErrorResponse = {
  error: string;
  details?: unknown;
};

/**
 * Common shape implemented by any feedback backend. The default
 * implementation is `SpecifyClient` (HTTP against the hosted API);
 * alternative implementations can target localStorage, in-memory state,
 * or a mock for tests.
 */
export type FeedbackClient = {
  /** With a Reviewer token, throws when it no longer works. */
  getConfig(reviewerToken?: string): Promise<WidgetConfig>;
  getFeedback(
    reviewerToken: string,
    url?: string,
  ): Promise<FeedbackListResponse>;
  /**
   * `screenshotAfter` is the page with `data.suggestedChanges` applied, while
   * `screenshot` shows it before them. It is kept only beside such changes.
   */
  createFeedback(
    data: CreateFeedbackData,
    reviewerToken: string,
    screenshot?: Blob,
    screenshotAfter?: Blob,
  ): Promise<CreateFeedbackResponse>;
  updateFeedback(
    id: string,
    data: UpdateFeedbackData,
    reviewerToken: string,
  ): Promise<UpdateFeedbackResponse>;
  deleteFeedback(id: string, reviewerToken: string): Promise<void>;
  getComments(id: string, reviewerToken: string): Promise<FeedbackComment[]>;
  addComment(id: string, body: string, reviewerToken: string): Promise<void>;
  deleteComment(
    id: string,
    commentId: string,
    reviewerToken: string,
  ): Promise<void>;
  attachScreenshot(
    feedbackId: string,
    screenshot: Blob,
    reviewerToken: string,
  ): Promise<void>;
  /**
   * Optional so a client injected before Recording existed keeps working: the
   * Widget attaches no Recording when it is absent.
   */
  attachRecording?(
    feedbackId: string,
    recording: Blob,
    details: RecordingDetails,
    reviewerToken: string,
  ): Promise<void>;
  /**
   * Optional so a client injected before the narrated Recording existed, such
   * as the marketing demo's, keeps compiling: the Widget does not offer the
   * narrated Recording when it is absent.
   */
  sendNarratedRecording?(
    upload: NarratedRecordingUpload,
    reviewerToken: string,
    options?: NarratedRecordingUploadOptions,
  ): Promise<NarratedRecordingUploadResult>;
};
