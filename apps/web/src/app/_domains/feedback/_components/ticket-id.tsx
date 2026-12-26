import { cn } from "@workspace/ui/lib/utils";

type TicketIdProps = {
  ticketId: string;
  className?: string;
};

/** A Feedback's ticket ID, such as `ACM-12`, in the monospaced type IDs use. */
export function TicketId({ ticketId, className }: TicketIdProps) {
  return (
    <span
      className={cn(
        "shrink-0 font-mono text-xs text-muted-foreground tabular-nums",
        className,
      )}
    >
      {ticketId}
    </span>
  );
}
