import { FeedbackStatusEnum, RequestTypeEnum } from "@/app/_domains/feedback";
import z from "zod";

export const TICKET_SORTS = [
  "type",
  "key",
  "status",
  "assignee",
  "reporter",
  "created",
  "updated",
] as const;

export const SORT_ORDERS = ["asc", "desc"] as const;

export const TICKET_TYPES = [
  ...RequestTypeEnum.options,
  "unclassified",
] as const;

/** What the assignee filter holds for nobody, beside the ids of Members. */
export const UNASSIGNED = "unassigned";

export const TICKET_SEARCH_MAX_LENGTH = 200;

export const ListTicketsSchema = z.object({
  projectId: z.string(),
  page: z.number().int().min(1),
  search: z.string().max(TICKET_SEARCH_MAX_LENGTH),
  // An empty list narrows nothing, except that Archived has to be asked for.
  statuses: z.array(FeedbackStatusEnum),
  // Ids of Reviewers. One of another Project, or of nobody, matches no ticket.
  reporters: z.array(z.string()).max(100),
  types: z.array(z.enum(TICKET_TYPES)),
  assignees: z.array(z.string()).max(100),
  sort: z.enum(TICKET_SORTS),
  order: z.enum(SORT_ORDERS),
});

export type ListTicketsInput = z.infer<typeof ListTicketsSchema>;
