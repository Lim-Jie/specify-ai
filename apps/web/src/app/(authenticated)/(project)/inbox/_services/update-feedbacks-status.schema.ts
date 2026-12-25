import z from "zod";

import { FeedbackStatusEnum } from "@/app/_domains/feedback";

export const UpdateFeedbacksStatusSchema = z.object({
  projectId: z.string(),
  feedbackIds: z.array(z.string()).min(1),
  status: FeedbackStatusEnum,
});

export type UpdateFeedbacksStatusInput = z.infer<
  typeof UpdateFeedbacksStatusSchema
>;
