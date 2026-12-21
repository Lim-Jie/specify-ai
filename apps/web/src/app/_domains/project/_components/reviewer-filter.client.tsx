"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { ReviewerAvatar } from "./reviewer-avatar.client";

type ReviewerOption = { id: string; name: string; colorSlot: number | null };

type ReviewerFilterProps = {
  reviewers: ReviewerOption[];
  /** Null means everyone. */
  value: string | null;
  onChange: (reviewerId: string | null) => void;
};

const EVERYONE = "all";

export function ReviewerFilter({
  reviewers,
  value,
  onChange,
}: ReviewerFilterProps) {
  return (
    <Select
      value={value ?? EVERYONE}
      onValueChange={(next) => onChange(next === EVERYONE ? null : next)}
    >
      <SelectTrigger
        className="w-full sm:w-[190px]"
        aria-label="Filter by user"
      >
        <SelectValue placeholder="Unknown user" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={EVERYONE}>All users</SelectItem>
        {reviewers.map((reviewer) => (
          <SelectItem key={reviewer.id} value={reviewer.id}>
            <ReviewerAvatar reviewer={reviewer} size={18} />
            <span className="truncate">{reviewer.name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
