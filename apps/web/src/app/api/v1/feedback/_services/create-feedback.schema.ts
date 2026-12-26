import {
  MAX_SUGGESTED_CHANGES,
  RequestTypeEnum,
  SuggestedChangesSchema,
} from "@/app/_domains/feedback";
import { FeedbackMetadataSchema } from "@/app/_domains/feedback/_services/feedback-metadata.schema";
import { z } from "zod";

const ConsoleEntrySchema = z.object({
  level: z.enum(["log", "info", "warn", "error", "debug"]),
  message: z.string(),
  timestamp: z.number(),
  // Consecutive identical messages collapsed into this one entry.
  count: z.number().int().min(1).optional(),
});

const NetworkEntrySchema = z.object({
  method: z.string(),
  url: z.string(),
  status: z.number(),
  duration: z.number(),
  timestamp: z.number(),
});

const LeftOutSchema = z.object({
  console: z.number().int().nonnegative(),
  network: z.number().int().nonnegative(),
});

/**
 * The whole Trail's ceiling, as UTF-8 JSON: the 256 KB a narrated Recording may
 * fill during its capture, its two tails of 50 + 50 entries of about 2 KB each
 * on either side, and the envelope, rounded up.
 */
export const DIAGNOSTIC_TRAIL_MAX_BYTES = 768 * 1024;

// More than fit in that ceiling. Counted before the entries are read, so a list
// that is far too long is refused as one issue rather than one per entry.
const DIAGNOSTIC_TRAIL_MAX_ENTRIES = 20_000;

export const DiagnosticTrailSchema = z
  .object({
    console: z
      .array(z.unknown())
      .max(DIAGNOSTIC_TRAIL_MAX_ENTRIES)
      .pipe(z.array(ConsoleEntrySchema)),
    network: z
      .array(z.unknown())
      .max(DIAGNOSTIC_TRAIL_MAX_ENTRIES)
      .pipe(z.array(NetworkEntrySchema)),
    // Entries the Widget left out of each stream to stay within its budget.
    leftOut: LeftOutSchema.optional(),
  })
  .refine(
    (trail) =>
      Buffer.byteLength(JSON.stringify(trail)) <= DIAGNOSTIC_TRAIL_MAX_BYTES,
    { message: "The Diagnostic Trail exceeds its size limit." },
  );

/**
 * The most the `data` of a new Feedback may take: its suggested changes, some
 * 2.5 MB at their own ceilings, its Trail and its metadata at theirs, and room
 * for the comment.
 */
export const FEEDBACK_DATA_MAX_BYTES = 4 * 1024 * 1024;

export const CreateFeedbackSchema = z.object({
  comment: z.string().trim().min(1),
  pageUrl: z.url(),
  selector: z.string().optional(),
  clickX: z.number().optional(),
  clickY: z.number().optional(),
  browserName: z.string().optional(),
  browserVersion: z.string().optional(),
  os: z.string().optional(),
  viewportWidth: z.number().int().optional(),
  viewportHeight: z.number().int().optional(),
  // Left out when it cannot be kept: the comment is worth more than what
  // describes its element, and an installed Widget cannot be asked to try again.
  metadata: FeedbackMetadataSchema.optional().catch(undefined),
  diagnosticTrail: DiagnosticTrailSchema.optional(),
  // Only the shape is checked: limits are applied by normalisation on ingest so
  // an over-limit payload from an outdated client is never rejected.
  customMetadata: z.record(z.string(), z.unknown()).optional(),
  // The Widget's word that a Recording upload follows; never stored.
  recordingFollows: z.boolean().optional(),
  // The Widget's word that a Screenshot upload follows; never stored.
  screenshotFollows: z.boolean().optional(),
  // Set by the voice assistant on the comments it writes.
  requestType: RequestTypeEnum.optional(),
  originalRequest: z.string().max(4000).optional(),
  // How it is now, where `comment` says how it should be.
  currentState: z.string().trim().max(1000).optional(),
  // What the Reviewer liked when the assistant tried it on a copy of the page.
  suggestedChanges: z
    .array(z.unknown())
    .max(MAX_SUGGESTED_CHANGES)
    .pipe(SuggestedChangesSchema)
    .optional(),
  // Kept only when the conversation is this Reviewer's own.
  voiceConversationId: z.string().optional(),
});

export type CreateFeedbackInput = z.infer<typeof CreateFeedbackSchema>;
