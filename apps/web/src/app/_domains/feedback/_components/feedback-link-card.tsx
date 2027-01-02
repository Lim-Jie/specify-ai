import { splitComment } from "@workspace/widget-core";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import {
  REQUEST_TYPE_LABELS,
  type RequestType,
} from "../_helpers/request-type";
import { getFeedbackStatusAppearance } from "./feedback-status-appearance";
import { TextWithColors } from "./text-with-colors";
import { TicketId } from "./ticket-id";

type FeedbackLinkListProps = {
  children: React.ReactNode;
};

/** The frame around a list of `FeedbackLinkCard`, one `li` for each. */
export function FeedbackLinkList({ children }: FeedbackLinkListProps) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {children}
    </ul>
  );
}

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
  /** Beside its ticket ID, such as when it was given. */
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
  "flex w-full gap-4 px-5 py-4 text-left transition-colors hover:bg-accent/60";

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
    <span className="line-clamp-3 text-base font-medium wrap-anywhere">
      <TextWithColors text={titleText} />
    </span>
  );
  const content = (
    <>
      {selection && (
        <span
          // The whole strip at the row's edge is the checkbox, so a near miss
          // does not open the Feedback.
          className="relative -my-4 -mr-4 -ml-5 flex w-13 shrink-0 items-center justify-center"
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
          className="aspect-[16/10] w-20 shrink-0 self-start rounded-md border object-cover object-top sm:w-28"
        />
      )}
      {/* The controls go under the text where it would be left less than
          `basis-40`: beside a picture on a phone. */}
      <span className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-2">
        <span className="flex min-w-0 flex-1 basis-40 flex-col items-start justify-center gap-1.5">
          {onOpen ? (
            // Its click reaches the row, which opens the Feedback.
            <button
              type="button"
              // Its ring goes around the row, on the inside: the frame of the
              // list cuts off what sticks out.
              className="text-left outline-none after:pointer-events-none after:absolute after:inset-0 after:ring-ring after:ring-inset focus-visible:after:ring-2"
            >
              {title}
            </button>
          ) : (
            title
          )}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <StatusIcon
                className={cn("size-4 shrink-0", appearance.iconClassName)}
              />
              <TicketId ticketId={feedback.ticketId} />
            </span>
            {feedback.requestType && (
              <span title="Request type">
                {REQUEST_TYPE_LABELS[feedback.requestType]}
              </span>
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
          selection?.isSelected && "bg-primary/5 hover:bg-primary/8",
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <Link
      href={`/inbox?feedbackId=${feedback.id}`}
      className={cn(
        CARD_CLASS_NAME,
        "ring-ring outline-none ring-inset focus-visible:ring-2",
      )}
    >
      {content}
    </Link>
  );
}
