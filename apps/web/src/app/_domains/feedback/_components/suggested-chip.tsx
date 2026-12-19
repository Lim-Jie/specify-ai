import { Lightbulb } from "lucide-react";

export function SuggestedChip() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-background px-1.5 py-px text-[11px] font-medium text-muted-foreground"
      title="Recommendation with the page before and after"
    >
      <Lightbulb className="size-3" aria-hidden />
      Suggested
    </span>
  );
}
