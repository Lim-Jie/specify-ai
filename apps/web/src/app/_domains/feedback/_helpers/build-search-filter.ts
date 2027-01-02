import { readTicketQuery } from "./ticket-id";

/**
 * Finds the Feedback of one Project that a search names: by its ticket ID, or
 * by any part of the text its row shows as the title, case ignored. An empty
 * search finds everything.
 */
export function buildSearchFilter(query: string, ticketPrefix: string) {
  const search = query.trim();
  if (!search) return {};
  const contains = {
    // Prisma hands `%` and `_` to the database as wildcards.
    contains: search.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  const ticket = readTicketQuery(search);

  return {
    OR: [
      { comment: contains },
      // Said rather than written: its first sentence stands in as the title.
      { comment: "", transcript: { firstSentence: contains } },
      ...(ticket && (ticket.ticketPrefix ?? ticketPrefix) === ticketPrefix
        ? [{ ticketNumber: ticket.ticketNumber }]
        : []),
    ],
  };
}
