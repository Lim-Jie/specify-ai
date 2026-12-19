import type { AgentDispatch } from "livekit-server-sdk";
import { describe, expect, it } from "vitest";
import { isAgentOnItsWay, isAgentParticipant } from "./read-agent-presence";

const NOW = new Date("2026-03-03T10:00:00.000Z");
const secondsAgo = (seconds: number) =>
  BigInt(NOW.getTime() - seconds * 1000) * 1_000_000n;

const PENDING = 0;
const RUNNING = 1;
const FAILED = 3;

function dispatch(
  createdSecondsAgo: number,
  jobs: { status: number; startedSecondsAgo: number }[] = [],
  deletedAt = 0n,
) {
  return {
    state: {
      createdAt: secondsAgo(createdSecondsAgo),
      deletedAt,
      jobs: jobs.map(({ status, startedSecondsAgo }) => ({
        state: { status, startedAt: secondsAgo(startedSecondsAgo) },
      })),
    },
  } as unknown as Pick<AgentDispatch, "state">;
}

describe("isAgentParticipant", () => {
  it("tells an agent from a browser", () => {
    expect(isAgentParticipant({ kind: 4 })).toBe(true);
    expect(isAgentParticipant({ kind: 0 })).toBe(false);
  });
});

describe("isAgentOnItsWay", () => {
  it.each([
    ["just asked for", dispatch(1), true],
    [
      "waiting for a worker",
      dispatch(2, [{ status: PENDING, startedSecondsAgo: 2 }]),
      true,
    ],
    [
      "starting",
      dispatch(40, [{ status: RUNNING, startedSecondsAgo: 3 }]),
      true,
    ],
    [
      "running for long, with no agent in the room",
      dispatch(40, [{ status: RUNNING, startedSecondsAgo: 39 }]),
      false,
    ],
    ["failed", dispatch(1, [{ status: FAILED, startedSecondsAgo: 1 }]), false],
    ["never picked up", dispatch(60), false],
    ["deleted", dispatch(1, [], secondsAgo(0)), false],
    ["without a state", { state: undefined }, false],
  ])("a dispatch %s", (_, given, expected) => {
    expect(isAgentOnItsWay(given, NOW)).toBe(expected);
  });
});
