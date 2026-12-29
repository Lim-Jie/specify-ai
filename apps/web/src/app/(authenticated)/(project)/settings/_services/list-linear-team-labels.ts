import { getTeamLabels } from "@/app/_domains/integration/_services/linear/get-team-labels";
import { runWithLinearClient } from "@/app/_domains/integration/_services/linear/run-with-linear-client";
import { prisma } from "@workspace/db";
import { getLinearAccess } from "./get-linear-access";
import type { ListLinearTeamLabelsInput } from "./list-linear-team-labels.schema";

export async function listLinearTeamLabels(
  {
    teamId,
    userId,
    headers,
  }: ListLinearTeamLabelsInput & { userId: string; headers: Headers },
  db: typeof prisma = prisma,
) {
  const { organizationId } = await getLinearAccess({ userId, headers }, db);
  return runWithLinearClient(
    organizationId,
    (client) => getTeamLabels({ client, organizationId, teamId }),
    db,
  );
}

export type ListLinearTeamLabelsOutput = Awaited<
  ReturnType<typeof listLinearTeamLabels>
>;
