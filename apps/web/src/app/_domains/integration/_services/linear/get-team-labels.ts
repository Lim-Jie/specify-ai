import type { LinearClient } from "@linear/sdk";

type TeamLabel = {
  id: string;
  name: string;
  color: string;
};

const teamLabelCache = new Map<
  string,
  { fetchedAt: number; labels: TeamLabel[] }
>();
const CACHE_TTL_MS = 60_000;

export async function getTeamLabels({
  client,
  organizationId,
  teamId,
}: {
  client: LinearClient;
  /** Whose client it is: what one Organization read is never served to another. */
  organizationId: string;
  teamId: string;
}): Promise<TeamLabel[]> {
  const cacheKey = `${organizationId}:${teamId}`;
  const cached = teamLabelCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.labels;
  }
  const team = await client.team(teamId);
  const labels = await team.labels();
  const mapped: TeamLabel[] = labels.nodes.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color,
  }));
  teamLabelCache.set(cacheKey, { fetchedAt: Date.now(), labels: mapped });
  return mapped;
}

export type GetTeamLabelsOutput = Awaited<ReturnType<typeof getTeamLabels>>;
