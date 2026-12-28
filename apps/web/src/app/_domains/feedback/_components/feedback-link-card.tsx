import { splitComment } from "@workspace/widget-core";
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
      /** Buttons and links of their own, after the type tag. */
      controls?: React.ReactNode;
    }
  // Without it, the card is a link to the Task board, which can hold no other.
  | { onOpen?: undefined; controls?: undefined }
);

const CARD_CLASS_NAME =
  "flex w-full gap-3 rounded-lg border bg-card p-3 text-left transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm";

/** A Feedback in a list outside the Task board. */
export function FeedbackLinkCard({
  feedback,
  onOpen,
  controls,
  children,
}: FeedbackLinkCardProps) {
  const appearance = getFeedbackStatusAppearance(feedback.status);
  const StatusIcon = appearance.icon;
  const title = (
    <span className="line-clamp-3 text-sm leading-snug">
      <TextWithColors text={splitComment(feedback.title).title} />
    </span>
  );
  const content = (
    <>
      {feedback.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- screenshots come from the deployment's own storage host, and image optimization is off in next.config.mjs
        <img
          src={feedback.imageUrl}
          alt=""
          loading="lazy"
          className="aspect-[16/10] w-24 shrink-0 self-start rounded-md border object-cover object-top sm:w-32"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-2">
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
          <TicketId ticketId={feedback.ticketId} />
          {feedback.requestType && (
            <RequestTypeChip requestType={feedback.requestType} />
          )}
          {controls && (
            <span
              className="inline-flex"
              onClick={(event) => event.stopPropagation()}
            >
              {controls}
            </span>
          )}
          {children}
        </span>
      </span>
    </>
  );

  if (onOpen) {
    // Not a button itself: the title is one, so the controls can sit beside it.
    return (
      <div
        onClick={onOpen}
        className={cn(CARD_CLASS_NAME, "relative cursor-pointer")}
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
