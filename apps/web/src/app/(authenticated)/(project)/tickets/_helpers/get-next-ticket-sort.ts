import type { ListTicketsInput } from "../_services/list-tickets.schema";

type TicketSorting = Pick<ListTicketsInput, "sort" | "order">;

// The latest is what people look for first; a name reads from A.
const NEWEST_FIRST: TicketSorting["sort"][] = ["key", "created", "updated"];

/** The sorting after a press on a column's header: a second press reverses it. */
export function getNextTicketSort(
  current: TicketSorting,
  sort: TicketSorting["sort"],
): TicketSorting {
  if (current.sort === sort) {
    return { sort, order: current.order === "asc" ? "desc" : "asc" };
  }
  return { sort, order: NEWEST_FIRST.includes(sort) ? "desc" : "asc" };
}
