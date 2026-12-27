import { z } from "zod";

export const FeedbackStatusEnum = z.enum([
  "new",
  "approved",
  "partially_approved",
  "rejected",
  "in_progress",
  "resolved",
  "closed",
]);

export const RequestTypeEnum = z.enum(["frontend", "backend", "both"]);

export const FeedbackItemSchema = z.object({
  comment: z.string().min(1).describe("The feedback comment / bug description"),
  pageUrl: z
    .string()
    .url()
    .describe("Page URL where the feedback was originally left"),
  status: FeedbackStatusEnum.optional().describe(
    "Initial status. Defaults to 'new'",
  ),
  requestType: RequestTypeEnum.optional().describe(
    "Which side of the product the feedback concerns",
  ),
  originalRequest: z
    .string()
    .max(4000)
    .optional()
    .describe("The reviewer's own words, when the comment was rewritten"),
  currentState: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .describe("How it is now, when the comment says how it should be"),
  selector: z
    .string()
    .optional()
    .describe("CSS selector of the targeted element"),
  clickX: z.number().optional().describe("Click X coordinate (px)"),
  clickY: z.number().optional().describe("Click Y coordinate (px)"),
  browserName: z.string().optional(),
  browserVersion: z.string().optional(),
  os: z.string().optional(),
  viewportWidth: z.number().int().optional(),
  viewportHeight: z.number().int().optional(),
  createdAt: z
    .string()
    .datetime()
    .optional()
    .describe(
      "Original creation timestamp (ISO 8601). Preserves dates when migrating from another tool",
    ),
  metadata: z
    .record(z.string(), z.any())
    .optional()
    .describe(
      "Arbitrary key/value pairs from the source tool (e.g. originalId, tags), up to 64 KB for each item",
    ),
});

/** A feedback item's ID, or its ticket ID such as `ACM-12`. */
export const FeedbackReferenceSchema = z
  .string()
  .regex(
    /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[A-Za-z]+-\d{1,9})$/i,
    "Pass the feedback ID or its ticket ID, such as ACM-12.",
  );
