import { formatTicketId, readTicketQuery } from "./ticket-id";

/**
 * Whether an item matches what was typed in the search box: its ticket ID
 * (`ACM-12`, `12` or `#12`) or any part of its comment, case ignored. An
 * empty search matches everything.
 */
export function matchesFeedbackSearch(
  item: { ticketId: string; comment: string },
  search: string,
): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;

  const ticket = readTicketQuery(query);
  if (ticket) {
    const [prefix] = item.ticketId.split("-");
    const named = formatTicketId(
      ticket.ticketPrefix ?? prefix ?? "",
      ticket.ticketNumber,
    );
    if (item.ticketId === named) return true;
  }
  return item.comment.toLowerCase().includes(query);
}
