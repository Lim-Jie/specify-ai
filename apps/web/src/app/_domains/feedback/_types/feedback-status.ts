import type { z } from "zod";

import type {
  FeedbackStatusEnum,
  VisibleFeedbackStatusEnum,
} from "../_helpers/feedback-status";

export type FeedbackStatus = z.infer<typeof FeedbackStatusEnum>;

export type VisibleFeedbackStatus = z.infer<typeof VisibleFeedbackStatusEnum>;
