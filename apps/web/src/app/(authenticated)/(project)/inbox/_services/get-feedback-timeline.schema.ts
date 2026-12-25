import z from "zod";

export const GetFeedbackTimelineSchema = z.object({
  feedbackId: z.string(),
});

export type GetFeedbackTimelineInput = z.infer<
  typeof GetFeedbackTimelineSchema
>;
