/** A Feedback's ticket ID, such as `ACM-12`: its Project's prefix and its number. */
export function formatTicketId(ticketPrefix: string, ticketNumber: number) {
  return `${ticketPrefix}-${ticketNumber}`;
}

/** The ticket ID of a row read with its number and its Project's prefix. */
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
