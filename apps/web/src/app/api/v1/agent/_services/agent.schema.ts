import {
  FeedbackLinkUrlSchema,
  FeedbackStatusEnum,
  RequestTypeEnum,
} from "@/app/_domains/feedback";
import { FeedbackMetadataSchema } from "@/app/_domains/feedback/_services/feedback-metadata.schema";
import { z } from "zod";

export const ListFeedbacksQuerySchema = z.object({
  status: FeedbackStatusEnum.optional(),
  request_type: RequestTypeEnum.optional(),
  page_url: z.url().optional(),
  video: z.uuid().optional(),
  project: z.string().min(1),
  format: z.enum(["json", "markdown"]).default("json"),
});

export type ListFeedbacksQueryInput = z.infer<typeof ListFeedbacksQuerySchema>;

// `format` carries a default, so a caller may omit it.
export type ListFeedbacksQueryValues = z.input<typeof ListFeedbacksQuerySchema>;

export const GetFeedbackQuerySchema = z.object({
  format: z.enum(["json", "markdown"]).default("json"),
});

export type GetFeedbackQueryInput = z.infer<typeof GetFeedbackQuerySchema>;

export const ListVideosQuerySchema = z.object({
  project: z.string().min(1),
});

export type ListVideosQueryInput = z.infer<typeof ListVideosQuerySchema>;

export const UpdateFeedbackStatusSchema = z.object({
  status: FeedbackStatusEnum,
});

export type UpdateFeedbackStatusInput = z.infer<
  typeof UpdateFeedbackStatusSchema
>;

export const LinkFeedbackSchema = z.object({ url: FeedbackLinkUrlSchema });

export type LinkFeedbackInput = z.infer<typeof LinkFeedbackSchema>;

export const GetProjectQuerySchema = z.object({
  project: z.string().min(1),
});

export type GetProjectQueryInput = z.infer<typeof GetProjectQuerySchema>;

// A Feedback's id, or its ticket ID such as `ACM-12`.
export const FeedbackIdSchema = z.union([
  z.uuid(),
  z.string().regex(/^[A-Za-z]+-\d{1,9}$/),
]);

const FeedbackItemSchema = z.object({
  comment: z.string().trim().min(1),
  pageUrl: z.url(),
  status: FeedbackStatusEnum.optional(),
  requestType: RequestTypeEnum.optional(),
  originalRequest: z.string().max(4000).optional(),
  currentState: z.string().trim().max(1000).optional(),
  selector: z.string().optional(),
  clickX: z.number().optional(),
  clickY: z.number().optional(),
  browserName: z.string().optional(),
  browserVersion: z.string().optional(),
  os: z.string().optional(),
  viewportWidth: z.number().int().optional(),
  viewportHeight: z.number().int().optional(),
  // Preserve original timestamp from the source tool — useful for migrations.
  createdAt: z.iso.datetime().optional(),
  metadata: FeedbackMetadataSchema.optional(),
});

export type CreateFeedbackItemInput = z.infer<typeof FeedbackItemSchema>;

export const CreateFeedbacksSchema = z.object({
  project: z.string().min(1),
  reviewer_name: z.string().trim().min(1).max(100).optional(),
  // Free-form tag (e.g. "bugherd", "marker.io") stamped into each feedback's
  // metadata so migrated items remain traceable to their origin tool.
  source: z.string().trim().min(1).max(50).optional(),
  // Counted before the items are read, so a list that is too long is refused as
  // a whole.
  feedbacks: z
    .array(z.unknown())
    .min(1)
    .max(100)
    .pipe(z.array(FeedbackItemSchema)),
});

export type CreateFeedbacksInput = z.infer<typeof CreateFeedbacksSchema>;
