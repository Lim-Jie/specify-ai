import { splitComment } from "@workspace/widget-core";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import type { RequestType } from "../_helpers/request-type";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";
import { RequestTypeChip } from "./request-type-chip";
import { TextWithColors } from "./text-with-colors";
import { TicketId } from "./ticket-id";

type FeedbackLinkCardProps = {
  feedback: {
    id: string;
    ticketId: string;
    title: string;
    status: string;
    requestType: RequestType | null;
    /** Only where the list shows pictures. */
    imageUrl?: string | null;
  };
  /** Beside the badge, such as when it was given. */
  children?: React.ReactNode;
} & (
  | {
      /** Opens it in place. */
      onOpen: () => void;
      /** Buttons and links of their own, at its right edge. */
      controls?: React.ReactNode;
      /** A checkbox at its left. */
      selection?: CardSelection;
    }
  // Without it, the card is a link to the Task board, which can hold no other.
  | { onOpen?: undefined; controls?: undefined; selection?: undefined }
);

type CardSelection = {
  isSelected: boolean;
  onToggle: () => void;
};

const CARD_CLASS_NAME =
  "flex w-full gap-3 rounded-lg border bg-card p-3 text-left transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm";

/** A Feedback in a list outside the Task board. */
export function FeedbackLinkCard({
  feedback,
  onOpen,
  controls,
  selection,
  children,
}: FeedbackLinkCardProps) {
  const appearance = getFeedbackStatusAppearance(feedback.status);
  const StatusIcon = appearance.icon;
  const titleText = splitComment(feedback.title).title;
  const title = (
    <span className="line-clamp-3 text-sm leading-snug font-semibold wrap-anywhere">
      <TextWithColors text={titleText} />
    </span>
  );
  const content = (
    <>
      {selection && (
        <span
          // The whole strip at the card's edge is the checkbox, so a near miss
          // does not open the Feedback.
          className="relative -my-3 -mr-3 -ml-3 flex w-10 shrink-0 items-center justify-center"
          onClick={(event) => event.stopPropagation()}
        >
          <Checkbox
            checked={selection.isSelected}
            onCheckedChange={selection.onToggle}
            aria-label={`Select ${feedback.ticketId}: ${titleText}`}
            className="after:absolute after:inset-0"
          />
        </span>
      )}
      {feedback.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- screenshots come from the deployment's own storage host, and image optimization is off in next.config.mjs
        <img
          src={feedback.imageUrl}
          alt=""
          loading="lazy"
          className="aspect-[16/10] w-24 shrink-0 self-start rounded-md border object-cover object-top sm:w-32"
        />
      )}
      {/* The controls go under the text where it would be left less than
          `basis-40`: beside a picture on a phone. */}
      <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-2">
        <span className="flex min-w-0 flex-1 basis-40 flex-col items-start gap-2">
          <span className="flex items-start gap-2">
            <StatusIcon
              className={cn("mt-0.5 size-4 shrink-0", appearance.iconClassName)}
            />
            {onOpen ? (
              // Its click reaches the card, which opens the Feedback.
              <button
                type="button"
                className="text-left outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
              >
                {title}
              </button>
            ) : (
              title
            )}
          </span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <TicketId
              ticketId={feedback.ticketId}
              className="rounded-full border bg-muted px-2 py-0.5 text-foreground"
            />
            {feedback.requestType && (
              <RequestTypeChip requestType={feedback.requestType} />
            )}
            {children}
          </span>
        </span>
        {controls && (
          <span
            className="ml-auto self-center empty:hidden"
            onClick={(event) => event.stopPropagation()}
          >
            {controls}
          </span>
        )}
      </span>
    </>
  );

  if (onOpen) {
    // Not a button itself: the title is one, so the controls can sit beside it.
    return (
      <div
        onClick={onOpen}
        className={cn(
          CARD_CLASS_NAME,
          "relative cursor-pointer",
          selection?.isSelected &&
            "border-primary/40 bg-primary/5 hover:border-primary/60 dark:border-primary dark:bg-primary/20 dark:hover:border-primary",
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <Link href={`/inbox?feedbackId=${feedback.id}`} className={CARD_CLASS_NAME}>
      {content}
    </Link>
  );
}
