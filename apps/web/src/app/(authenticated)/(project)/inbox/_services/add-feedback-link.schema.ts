import { UpsertFeedbackLinkSchema } from "@/app/_domains/feedback/_services/upsert-feedback-link.schema";
import z from "zod";

export const AddFeedbackLinkSchema = UpsertFeedbackLinkSchema.extend({
  feedbackId: z.string(),
});

export type AddFeedbackLinkInput = z.infer<typeof AddFeedbackLinkSchema>;
