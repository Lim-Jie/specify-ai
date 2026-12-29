import { formatTicketId } from "@/app/_domains/feedback";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { ListTicketReportersInput } from "./list-ticket-reporters.schema";

/** Everyone who reported a ticket of the Project, archived ones too, by name. */
export async function listTicketReporters(
  { projectId, userId }: ListTicketReportersInput & { userId: string },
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

  const [reviewers, firstTickets] = await Promise.all([
    db.reviewer.findMany({
      where: { projectId, feedback: { some: {} } },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, colorSlot: true, email: true },
    }),
    // Grouped by the database: `take: 1` on the relation reads every ticket.
    db.feedback.groupBy({
      by: ["reviewerId"],
      where: { projectId },
      _min: { ticketNumber: true },
    }),
  ]);

  const firstTicketNumbers = new Map(
    firstTickets.map(({ reviewerId, _min }) => [reviewerId, _min.ticketNumber]),
  );
  const countByName = new Map<string, number>();
  for (const { name } of reviewers) {
    countByName.set(name, (countByName.get(name) ?? 0) + 1);
  }

  return reviewers
    .map(({ id, name, colorSlot, email }) => {
      const firstTicketNumber = firstTicketNumbers.get(id);
      return {
        id,
        name,
        colorSlot,
        // Each import and each Video brings its own Reviewers, so one name may
        // stand for several. A ticket has one reporter, so it tells them apart.
        namesake:
          firstTicketNumber && countByName.get(name) !== 1
            ? {
                email,
                firstTicketId: formatTicketId(
                  project.ticketPrefix,
                  firstTicketNumber,
                ),
              }
            : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type ListTicketReportersOutput = Awaited<
  ReturnType<typeof listTicketReporters>
>;
