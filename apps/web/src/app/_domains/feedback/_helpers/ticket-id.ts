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
 * The ticket a search names, or null when it names none: `ACM-12` and `acm-12`
 * name 12 of the prefix `ACM`; `#12` and `12` name 12 of any prefix.
 */
export function readTicketQuery(query: string) {
  const match = /^(?:([A-Za-z]+)-|#)?(\d{1,9})$/.exec(query.trim());
  if (!match?.[2]) return null;
  return {
    ticketPrefix: match[1]?.toUpperCase() ?? null,
    ticketNumber: Number(match[2]),
  };
}

/**
 * Which Feedback a caller names by its id or by its ticket ID, such as
 * `ACM-12`, as a Prisma filter. The caller keeps its own Project scope beside
 * it. A prefix is unique within an Organization, but a caller whose scope spans
 * more still refuses a ticket ID that matches twice rather than guess.
 */
export function feedbackReferenceWhere(reference: string) {
  const match = /^([A-Za-z]+)-(\d{1,9})$/.exec(reference);
  if (!match?.[1] || !match[2]) return { id: reference };
  return {
    ticketNumber: Number(match[2]),
    project: { ticketPrefix: match[1].toUpperCase() },
  };
}
