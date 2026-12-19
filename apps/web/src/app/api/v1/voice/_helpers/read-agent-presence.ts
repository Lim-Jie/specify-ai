import type { AgentDispatch, ParticipantInfo } from "livekit-server-sdk";

// `ParticipantInfo_Kind.AGENT` and `JobStatus`, which the SDK does not export.
const AGENT_PARTICIPANT_KIND = 4;
const JOB_PENDING = 0;
const JOB_RUNNING = 1;

// A job still marked as running this long after it started, with no agent in
// the room, belongs to a worker that died.
const AGENT_JOIN_GRACE_MS = 15_000;

export function isAgentParticipant({ kind }: Pick<ParticipantInfo, "kind">) {
  return Number(kind) === AGENT_PARTICIPANT_KIND;
}

/** Whether a dispatch is about to bring an agent into the room. */
export function isAgentOnItsWay(
  { state }: Pick<AgentDispatch, "state">,
  now: Date,
): boolean {
  if (!state || state.deletedAt > 0n) return false;

  const jobStates = state.jobs.flatMap((job) => (job.state ? [job.state] : []));
  const isOver =
    jobStates.length > 0 &&
    jobStates.every(
      ({ status }) =>
        Number(status) !== JOB_PENDING && Number(status) !== JOB_RUNNING,
    );
  if (isOver) return false;

  const latest = [
    state.createdAt,
    ...jobStates.map(({ startedAt }) => startedAt),
  ].reduce((a, b) => (a > b ? a : b));
  // LiveKit gives nanoseconds.
  return now.getTime() - Number(latest / 1_000_000n) < AGENT_JOIN_GRACE_MS;
}
