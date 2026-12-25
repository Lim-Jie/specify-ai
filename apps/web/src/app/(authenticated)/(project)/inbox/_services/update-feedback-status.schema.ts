import z from "zod";

import { FeedbackStatusEnum } from "@/app/_domains/feedback";

export const UpdateFeedbackStatusSchema = z.object({
  feedbackId: z.string(),
  status: FeedbackStatusEnum,
});

export type UpdateFeedbackStatusInput = z.infer<
  typeof UpdateFeedbackStatusSchema
>;
