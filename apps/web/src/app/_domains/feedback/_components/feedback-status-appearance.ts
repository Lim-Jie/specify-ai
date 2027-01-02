import {
  Archive,
  Ban,
  CircleDashed,
  CirclePlus,
  Contrast,
  ThumbsUp,
} from "lucide-react";
import { ResolvedIcon } from "./resolved-icon";

// Colour is reserved for status, so the rest of the board stays neutral.
const FEEDBACK_STATUS_APPEARANCE = {
  new: {
    icon: CirclePlus,
    iconClassName: "text-info",
    swatchClassName: "bg-info",
    pillClassName: "border-info/25 bg-info/8 text-info",
  },
  approved: {
    icon: ThumbsUp,
    iconClassName: "text-teal-700 dark:text-teal-300",
    swatchClassName: "bg-teal-600",
    pillClassName:
      "border-teal-600/25 bg-teal-600/8 text-teal-700 dark:text-teal-300",
  },
  partially_approved: {
    icon: Contrast,
    iconClassName: "text-violet-700 dark:text-violet-300",
    swatchClassName: "bg-violet-600",
    // violet-500 is outside sRGB, which draws a yellow fringe on a round border.
    pillClassName:
      "border-violet-600/25 bg-violet-600/8 text-violet-700 dark:text-violet-300",
  },
  rejected: {
    icon: Ban,
    iconClassName: "text-destructive",
    swatchClassName: "bg-destructive",
    pillClassName: "border-destructive/25 bg-destructive/8 text-destructive",
  },
  in_progress: {
    icon: CircleDashed,
    iconClassName: "text-warning",
    swatchClassName: "bg-warning",
    pillClassName: "border-warning/25 bg-warning/8 text-warning",
  },
  resolved: {
    icon: ResolvedIcon,
    iconClassName: "text-success",
    swatchClassName: "bg-success",
    pillClassName: "border-success/25 bg-success/8 text-success",
  },
  // Not on the board, but an archived Feedback can still be shown.
  closed: {
    icon: Archive,
    iconClassName: "text-muted-foreground",
    swatchClassName: "bg-muted-foreground",
    pillClassName: "border-border bg-muted text-muted-foreground",
  },
} as const;

export function getFeedbackStatusAppearance(status: string) {
  return status in FEEDBACK_STATUS_APPEARANCE
    ? FEEDBACK_STATUS_APPEARANCE[
        status as keyof typeof FEEDBACK_STATUS_APPEARANCE
      ]
    : FEEDBACK_STATUS_APPEARANCE.new;
}
