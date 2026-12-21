import { Lightbulb } from "lucide-react";
import { FeedbackChip } from "./feedback-chip";

export function SuggestedChip() {
  return (
    <FeedbackChip>
      <Lightbulb aria-hidden />
      Suggested
    </FeedbackChip>
  );
}
