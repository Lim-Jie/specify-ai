import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { Scale } from "lucide-react";
import type { BoardColumnId } from "../../_helpers/board-columns";

// Decision holds several Statuses, so it takes the colour of none of them.
const DECISION_APPEARANCE = {
  icon: Scale,
  iconClassName: "text-muted-foreground",
  swatchClassName: "bg-muted-foreground",
} as const;

export function getBoardColumnAppearance(columnId: BoardColumnId) {
  return columnId === "decision"
    ? DECISION_APPEARANCE
    : getFeedbackStatusAppearance(columnId);
}
