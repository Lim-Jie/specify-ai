import { ConflictError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { deriveTicketPrefix } from "../_helpers/derive-ticket-prefix";
import { listTicketPrefixCandidates } from "../_helpers/list-ticket-prefix-candidates";

/**
 * The first ticket prefix no other Project of the Organization holds, so a
 * ticket ID names one Feedback across it. The unique index on the pair stops
 * two Projects created at the same moment from both taking it.
 */
export async function findFreeTicketPrefix(
  {
    organizationId,
    projectName,
  }: { organizationId: string; projectName: string },
  db: Pick<typeof prisma, "project"> = prisma,
) {
  const taken = await db.project.findMany({
    where: {
      organizationId,
      ticketPrefix: { startsWith: deriveTicketPrefix(projectName) },
    },
    select: { ticketPrefix: true },
  });
  const takenPrefixes = new Set(taken.map((project) => project.ticketPrefix));
  const free = listTicketPrefixCandidates(projectName).find(
    (candidate) => !takenPrefixes.has(candidate),
  );
  if (!free) {
    throw new ConflictError("Rename the project to give it a ticket prefix.");
  }
  return free;
}

export type FindFreeTicketPrefixOutput = Awaited<
  ReturnType<typeof findFreeTicketPrefix>
>;
