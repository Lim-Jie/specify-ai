import z from "zod";

import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";

export const MoveFeedbackSchema = z.object({
  projectId: z.string(),
  feedbackId: z.string(),
  // Archived Feedback has no column, so it has no Rank either.
  status: VisibleFeedbackStatusEnum,
  beforeId: z.string().nullable(),
  afterId: z.string().nullable(),
});

export type MoveFeedbackInput = z.infer<typeof MoveFeedbackSchema>;
