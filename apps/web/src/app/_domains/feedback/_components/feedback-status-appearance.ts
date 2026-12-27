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
    iconClassName: "text-blue-500",
    swatchClassName: "bg-blue-500",
    pillClassName:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  approved: {
    icon: ThumbsUp,
    iconClassName: "text-teal-500",
    swatchClassName: "bg-teal-500",
    pillClassName:
      "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300",
  },
  partially_approved: {
    icon: Contrast,
    iconClassName: "text-violet-500",
    swatchClassName: "bg-violet-500",
    // violet-500 is outside sRGB, which draws a yellow fringe on a round border.
    pillClassName:
      "border-violet-600/30 bg-violet-600/10 text-violet-700 dark:text-violet-300",
  },
  rejected: {
    icon: Ban,
    iconClassName: "text-destructive",
    swatchClassName: "bg-destructive",
    // The destructive token is too light for text of this size.
    pillClassName:
      "border-destructive/30 bg-destructive/10 text-rose-700 dark:text-rose-300",
  },
  in_progress: {
    icon: CircleDashed,
    iconClassName: "text-amber-500",
    swatchClassName: "bg-amber-500",
    pillClassName:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  resolved: {
    icon: ResolvedIcon,
    iconClassName: "text-success",
    swatchClassName: "bg-success",
    pillClassName: "border-success/30 bg-success/10 text-success",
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
