import type { FeedbackTitleOrigin } from "@/app/_domains/feedback";
import { splitComment } from "@workspace/widget-core";
import { cn } from "@workspace/ui/lib/utils";

type FeedbackTitleTextProps = {
  text: string;
  source: FeedbackTitleOrigin;
  className?: string;
  /** Sets the rest of a note apart from its title. Without it they run on. */
  descriptionClassName?: string;
  /** Leaves the rest of a note out. */
  titleOnly?: boolean;
};

/**
 * A Feedback's title as the inbox shows it: a written note as is, a first
 * sentence said in typographic quotes, a fallback label muted.
 */
export function FeedbackTitleText({
  text,
  source,
  className,
  descriptionClassName,
  titleOnly = false,
}: FeedbackTitleTextProps) {
  if (source === "note" && (titleOnly || descriptionClassName !== undefined)) {
    const { title, description } = splitComment(text);
    return (
      <>
        <p className={className}>{title}</p>
        {description && !titleOnly && (
          <p className={descriptionClassName}>{description}</p>
        )}
      </>
    );
  }
  return (
    <p className={cn(className, source === "label" && "text-muted-foreground")}>
      {source === "firstSentence" ? `“${text}”` : text}
    </p>
  );
}
