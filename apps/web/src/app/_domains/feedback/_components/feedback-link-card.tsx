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
  /** Opens it in place. Without it, the card is a link to the Task board. */
  onOpen?: () => void;
  /** Beside the badge, such as when it was given. */
  children?: React.ReactNode;
};

const CARD_CLASS_NAME =
  "flex w-full gap-3 rounded-lg border bg-card p-3 text-left transition-[box-shadow,border-color] hover:border-foreground/20 hover:shadow-sm";

/** A Feedback in a list outside the Task board. */
export function FeedbackLinkCard({
  feedback,
  onOpen,
  children,
}: FeedbackLinkCardProps) {
  const appearance = getFeedbackStatusAppearance(feedback.status);
  const StatusIcon = appearance.icon;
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
          <span className="line-clamp-3 text-sm leading-snug">
            <TextWithColors text={splitComment(feedback.title).title} />
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <TicketId ticketId={feedback.ticketId} />
          {feedback.requestType && (
            <RequestTypeChip requestType={feedback.requestType} />
          )}
          {children}
        </span>
      </span>
    </>
  );

  if (onOpen) {
    return (
      <button type="button" onClick={onOpen} className={CARD_CLASS_NAME}>
        {content}
      </button>
    );
  }

  return (
    <Link href={`/inbox?feedbackId=${feedback.id}`} className={CARD_CLASS_NAME}>
      {content}
    </Link>
  );
}
