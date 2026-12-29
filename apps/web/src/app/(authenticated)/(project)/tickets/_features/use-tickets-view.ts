import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import type { Route } from "next";
import {
  createSerializer,
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import {
  SORT_ORDERS,
  TICKET_SORTS,
  TICKET_TYPES,
} from "../_services/list-tickets.schema";

const viewParsers = {
  q: parseAsString.withDefault(""),
  status: parseAsArrayOf(
    parseAsStringLiteral(FeedbackStatusEnum.options),
  ).withDefault([]),
  reporter: parseAsArrayOf(parseAsString).withDefault([]),
  type: parseAsArrayOf(parseAsStringLiteral(TICKET_TYPES)).withDefault([]),
  assignee: parseAsArrayOf(parseAsString).withDefault([]),
  sort: parseAsStringLiteral(TICKET_SORTS).withDefault("created"),
  order: parseAsStringLiteral(SORT_ORDERS).withDefault("desc"),
  page: parseAsInteger.withDefault(1),
  feedbackId: parseAsString,
};

const serializeView = createSerializer(viewParsers);

/**
 * What the Tickets page shows, kept in the address: a view can be shared, and
 * the back button undoes one step at a time.
 */
export function useTicketsView() {
  const [view, setView] = useQueryStates(viewParsers, { history: "push" });

  return {
    view,
    setView,
    isFiltered:
      view.q.trim() !== "" ||
      view.status.length > 0 ||
      view.reporter.length > 0 ||
      view.type.length > 0 ||
      view.assignee.length > 0,
    clearFilters: () =>
      void setView({
        q: null,
        status: null,
        reporter: null,
        type: null,
        assignee: null,
        page: null,
      }),
    getTicketHref: (feedbackId: string) =>
      serializeView("/tickets", { ...view, feedbackId }) as Route,
  };
}

export type TicketsView = ReturnType<typeof useTicketsView>;
