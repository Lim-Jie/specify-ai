import { Badge } from "@workspace/ui/components/badge";
import { cn } from "@workspace/ui/lib/utils";

type FeedbackChipProps = Omit<React.ComponentProps<typeof Badge>, "variant">;

/** The quiet, rounded badge for a fact about a Feedback. */
export function FeedbackChip({ className, ...props }: FeedbackChipProps) {
  return (
    <Badge
      variant="outline"
      className={cn("px-2.5 py-1 text-muted-foreground", className)}
      {...props}
    />
  );
}
