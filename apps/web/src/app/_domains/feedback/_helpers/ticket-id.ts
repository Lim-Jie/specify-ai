/** A Feedback's ticket ID, such as `ACM-12`: its Project's prefix and its number. */
export function formatTicketId(ticketPrefix: string, ticketNumber: number) {
  return `${ticketPrefix}-${ticketNumber}`;
}

/** What a ticket ID needs, selected beside the Feedback. */
export const TICKET_ID_SELECT = {
  ticketNumber: true,
  project: { select: { ticketPrefix: true } },
} as const;

/** The ticket ID of a row read with `TICKET_ID_SELECT`. */
export function readTicketId(row: {
  ticketNumber: number;
  project: { ticketPrefix: string };
}) {
  return formatTicketId(row.project.ticketPrefix, row.ticketNumber);
}

/**
 * The ticket number a search names, or null when it names none: `ACM-12`,
 * `acm-12`, `#12` and `12` all name 12. The prefix is not checked, since a
 * search runs within one Project.
 */
export function readTicketNumberQuery(query: string) {
  const match = /^(?:[A-Za-z]+-|#)?(\d{1,9})$/.exec(query.trim());
  return match ? Number(match[1]) : null;
}
