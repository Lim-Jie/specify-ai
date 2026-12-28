import { isTitleKept, joinFeedbackText } from "@/app/_domains/feedback";
import z from "zod";

// The longest text a Feedback takes where its Reviewer has a limit. One that is
// longer already, left where there is none, can still be corrected.
function getMaxLength(previousText: string) {
  return Math.max(5000, previousText.length);
}

export const UpdateFeedbackTextSchema = z
  .object({
    feedbackId: z.string(),
    // The stored text the edit started from, so nobody's newer words are lost.
    previousText: z.string(),
    title: z.string().trim().min(1, "Enter a title."),
    description: z.string().trim(),
  })
  .refine(isTitleKept, {
    path: ["title"],
    message: "Keep the title to one sentence, or add a description.",
  })
  .refine(
    ({ previousText, ...parts }) =>
      joinFeedbackText(parts).length <= getMaxLength(previousText),
    {
      path: ["description"],
      error: "This is too long. Shorten the description.",
    },
  );

export type UpdateFeedbackTextInput = z.infer<typeof UpdateFeedbackTextSchema>;
