"use client";

import { cn } from "@workspace/ui/lib/utils";
import { Facehash } from "facehash";
import { getReviewerColor } from "../_helpers/reviewer-colors";

type ReviewerAvatarProps = {
  reviewer: { name: string; colorSlot: number | null };
  /** In pixels. */
  size?: number;
  className?: string;
};

// Below this the letter under the face is a smudge.
const MIN_SIZE_WITH_INITIAL = 32;

/** The name always stands beside it, so it says nothing to a screen reader. */
export function ReviewerAvatar({
  reviewer,
  size = 24,
  className,
}: ReviewerAvatarProps) {
  return (
    <Facehash
      aria-hidden
      name={reviewer.name}
      size={size}
      colors={[getReviewerColor(reviewer.colorSlot)]}
      variant="solid"
      intensity3d="subtle"
      interactive={false}
      showInitial={size >= MIN_SIZE_WITH_INITIAL}
      className={cn(
        "shrink-0 rounded-full font-semibold text-black",
        className,
      )}
    />
  );
}
