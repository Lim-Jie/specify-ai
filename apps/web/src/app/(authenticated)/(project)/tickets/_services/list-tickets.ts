import { readInboxFeedbackTitle } from "@/app/(authenticated)/(project)/inbox/_services/_inbox-feedback-projection";
import {
  formatTicketId,
  readRequestType,
  readTicketQuery,
} from "@/app/_domains/feedback";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { Prisma } from "@workspace/db/types";
import { sliceByStatus } from "../_helpers/slice-by-status";
import { UNASSIGNED, type ListTicketsInput } from "./list-tickets.schema";

const PAGE_SIZE = 50;

type SortOrder = ListTicketsInput["order"];

// Status is not here: `sliceByStatus` orders it.
const ORDER_BY = {
  type: (order) => ({ requestType: { sort: order, nulls: "last" } }),
  key: (order) => ({ ticketNumber: order }),
  assignee: (order) => ({ assignee: { user: { name: order } } }),
  reporter: (order) => ({ reviewer: { name: order } }),
  created: (order) => ({ createdAt: order }),
  updated: (order) => ({ updatedAt: order }),
} satisfies Record<
  Exclude<ListTicketsInput["sort"], "status">,
  (order: SortOrder) => Prisma.FeedbackOrderByWithRelationInput
>;

/**
 * One page of a Project's Feedback, page and Video alike, as the Tickets page
 * shows it. A page past the end answers with the last one.
 */
export async function listTickets(
  {
    projectId,
    page: askedPage,
    sort,
    order,
    userId,
    ...filters
  }: ListTicketsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true, ticketPrefix: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  // Membership in the Project's Organization needs the loaded Project, so the
  // denial lives here rather than at the transport edge.
  const membership = await db.member.findFirst({
    where: { organizationId: project.organizationId, userId },
    select: { id: true },
  });

  if (!membership) {
    throw new ForbiddenError("Access denied.");
  }

  const where: Prisma.FeedbackWhereInput = {
    projectId,
    AND: [
      searchWhere(filters.search.trim(), project.ticketPrefix),
      filters.statuses.length > 0
        ? { status: { in: filters.statuses } }
        : { status: { not: "closed" } },
      filters.reporters.length > 0
        ? { reviewerId: { in: filters.reporters } }
        : {},
      typesWhere(filters.types),
      assigneesWhere(filters.assignees),
    ],
  };

  const groups = await db.feedback.groupBy({
    by: ["status"],
    where,
    _count: { _all: true },
  });
  const counts = groups.map(({ status, _count }) => ({
    status,
    count: _count._all,
  }));
  const totalCount = counts.reduce((total, { count }) => total + count, 0);
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(askedPage, pageCount);
  const range = { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };

  const slices: Pick<Prisma.FeedbackFindManyArgs, "where" | "skip" | "take">[] =
    sort === "status"
      ? sliceByStatus({ counts, order, ...range }).map(
          ({ status, ...slice }) => ({
            ...slice,
            where: { AND: [where, { status }] },
          }),
        )
      : [{ ...range, where }];

  const rows = await Promise.all(
    slices.map((slice) =>
      db.feedback.findMany({
        ...slice,
        orderBy: [
          ...(sort === "status" ? [] : [ORDER_BY[sort](order)]),
          // Equal rows keep their order from one page to the next.
          { ticketNumber: "desc" },
        ],
        select: {
          id: true,
          ticketNumber: true,
          createdAt: true,
          updatedAt: true,
          status: true,
          requestType: true,
          comment: true,
          recordingDurationMs: true,
          transcript: { select: { firstSentence: true } },
          reviewer: { select: { name: true, colorSlot: true } },
          assignee: {
            select: { id: true, user: { select: { name: true, image: true } } },
          },
        },
      }),
    ),
  );

  return {
    tickets: rows.flat().map((row) => ({
      id: row.id,
      ticketId: formatTicketId(project.ticketPrefix, row.ticketNumber),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      status: row.status,
      requestType: readRequestType(row.requestType),
      ...readInboxFeedbackTitle(row),
      reviewer: row.reviewer,
      assignee: row.assignee && {
        id: row.assignee.id,
        name: row.assignee.user.name,
        image: row.assignee.user.image,
      },
    })),
    totalCount,
    page,
    pageCount,
    pageSize: PAGE_SIZE,
  };
}

function searchWhere(
  search: string,
  ticketPrefix: string,
): Prisma.FeedbackWhereInput {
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

function typesWhere(
  types: ListTicketsInput["types"],
): Prisma.FeedbackWhereInput {
  if (types.length === 0) return {};
  return {
    OR: [
      { requestType: { in: types } },
      ...(types.includes("unclassified") ? [{ requestType: null }] : []),
    ],
  };
}

function assigneesWhere(
  assignees: ListTicketsInput["assignees"],
): Prisma.FeedbackWhereInput {
  if (assignees.length === 0) return {};
  return {
    OR: [
      { assigneeId: { in: assignees } },
      ...(assignees.includes(UNASSIGNED) ? [{ assigneeId: null }] : []),
    ],
  };
}

export type ListTicketsOutput = Awaited<ReturnType<typeof listTickets>>;
