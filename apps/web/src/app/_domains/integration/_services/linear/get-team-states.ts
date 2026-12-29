import type { LinearClient } from "@linear/sdk";

import type { LinearStateType } from "../../_helpers/linear/state-mapping";
import {
  isLinearNotFoundError,
  LinearTeamUnavailableError,
} from "./linear-errors";

type TeamState = {
  id: string;
  name: string;
  type: LinearStateType;
  color: string;
};

const teamStateCache = new Map<
  string,
  { fetchedAt: number; states: TeamState[] }
>();
const CACHE_TTL_MS = 60_000;

export async function getTeamStates({
  client,
  organizationId,
  teamId,
}: {
  client: LinearClient;
  /** Whose client it is: what one Organization read is never served to another. */
  organizationId: string;
  teamId: string;
}): Promise<TeamState[]> {
  const cacheKey = `${organizationId}:${teamId}`;
  const cached = teamStateCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.states;
  }

  const states = await readStates(client, teamId);
  // In the order of the board: the first state of a type is the one to write,
  // so In Progress comes before a later In Review.
  const mapped: TeamState[] = [...states]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type as LinearStateType,
      color: s.color,
    }));
  teamStateCache.set(cacheKey, { fetchedAt: Date.now(), states: mapped });
  return mapped;
}

export type GetTeamStatesOutput = Awaited<ReturnType<typeof getTeamStates>>;

async function readStates(client: LinearClient, teamId: string) {
  try {
    const team = await client.team(teamId);
    const { nodes } = await team.states({ first: 250 });
    return nodes;
  } catch (error) {
    if (isLinearNotFoundError(error)) throw new LinearTeamUnavailableError();
    throw error;
  }
}
