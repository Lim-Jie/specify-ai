import { RequestTypeEnum } from "@/app/_domains/feedback";
import z from "zod";

export const UpdateFeedbackRequestTypeSchema = z.object({
  feedbackId: z.string(),
  // Null puts the Feedback back to not classified.
  requestType: RequestTypeEnum.nullable(),
});

export type UpdateFeedbackRequestTypeInput = z.infer<
  typeof UpdateFeedbackRequestTypeSchema
>;
