import type { z } from "zod";

import type { FeedbackPhaseEnum } from "../_helpers/feedback-phase";

export type FeedbackPhase = z.infer<typeof FeedbackPhaseEnum>;
