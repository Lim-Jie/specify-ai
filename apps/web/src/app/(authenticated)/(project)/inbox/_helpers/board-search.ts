import { readTicketNumberQuery } from "@/app/_domains/feedback";

/**
 * Whether a board item matches what was typed in the search box: its ticket
 * ID (`ACM-12`, `12` or `#12`) or any part of its title, case ignored. An
 * empty search matches everything.
 */
export function matchesBoardSearch(
  item: { ticketId: string; comment: string },
  search: string,
): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;

  const ticketNumber = readTicketNumberQuery(query);
  if (
    ticketNumber !== null &&
    item.ticketId.toLowerCase().endsWith(`-${ticketNumber}`) &&
    (!query.includes("-") || item.ticketId.toLowerCase() === query)
  ) {
    return true;
  }
  return item.comment.toLowerCase().includes(query);
}
