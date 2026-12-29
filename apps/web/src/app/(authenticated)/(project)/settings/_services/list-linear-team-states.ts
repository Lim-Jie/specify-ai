import { getTeamStates } from "@/app/_domains/integration/_services/linear/get-team-states";
import { runWithLinearClient } from "@/app/_domains/integration/_services/linear/run-with-linear-client";
import { prisma } from "@workspace/db";
import { getLinearAccess } from "./get-linear-access";
import type { ListLinearTeamStatesInput } from "./list-linear-team-states.schema";

export async function listLinearTeamStates(
  {
    teamId,
    userId,
    headers,
  }: ListLinearTeamStatesInput & { userId: string; headers: Headers },
  db: typeof prisma = prisma,
) {
  const { organizationId } = await getLinearAccess({ userId, headers }, db);
  return runWithLinearClient(
    organizationId,
    (client) => getTeamStates({ client, organizationId, teamId }),
    db,
  );
}

export type ListLinearTeamStatesOutput = Awaited<
  ReturnType<typeof listLinearTeamStates>
>;
