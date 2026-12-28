import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verificationTestDouble } from "../../_helpers/github/verification-test-double";
import { claimGitHubState } from "./claim-github-state";
import { createGitHubState } from "./create-github-state";

vi.mock("@workspace/db", () => ({ prisma: {} }));

type Db = NonNullable<Parameters<typeof claimGitHubState>[1]>;

const verification = verificationTestDouble();
const db = { verification: verification.table } as unknown as Db;

const owner = { userId: "user_1", organizationId: "org_1" };

beforeEach(() => {
  vi.useFakeTimers();
  verification.clear();
});
afterEach(() => vi.useRealTimers());

function openState() {
  return createGitHubState(
    { purpose: "connect", owner, content: { installationId: 42 } },
    db,
  );
}

describe("claimGitHubState", () => {
  it("gives back what the state was opened with", async () => {
    const state = await openState();

    await expect(
      claimGitHubState({ purpose: "connect", owner, state }, db),
    ).resolves.toEqual({ installationId: 42 });
  });

  it("accepts a state once", async () => {
    const state = await openState();
    await claimGitHubState({ purpose: "connect", owner, state }, db);

    await expect(
      claimGitHubState({ purpose: "connect", owner, state }, db),
    ).resolves.toBeNull();
  });

  it("accepts it once when it comes back twice at the same time", async () => {
    const state = await openState();

    const claims = await Promise.all([
      claimGitHubState({ purpose: "connect", owner, state }, db),
      claimGitHubState({ purpose: "connect", owner, state }, db),
    ]);

    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it.each([
    ["another person", { userId: "user_2", organizationId: "org_1" }],
    ["another organization", { userId: "user_1", organizationId: "org_2" }],
  ])("refuses %s, and leaves it to its owner", async (_case, stranger) => {
    const state = await openState();

    await expect(
      claimGitHubState({ purpose: "connect", owner: stranger, state }, db),
    ).resolves.toBeNull();
    await expect(
      claimGitHubState({ purpose: "connect", owner, state }, db),
    ).resolves.not.toBeNull();
  });

  it("refuses a state opened for another purpose", async () => {
    const state = await openState();

    await expect(
      claimGitHubState({ purpose: "app", owner, state }, db),
    ).resolves.toBeNull();
  });

  it("refuses a state nobody opened", async () => {
    await openState();

    await expect(
      claimGitHubState({ purpose: "connect", owner, state: "made-up" }, db),
    ).resolves.toBeNull();
  });

  it("refuses a state older than ten minutes", async () => {
    const state = await openState();
    vi.advanceTimersByTime(10 * 60 * 1000);

    await expect(
      claimGitHubState({ purpose: "connect", owner, state }, db),
    ).resolves.toBeNull();
  });
});

describe("createGitHubState", () => {
  it("stores no state in clear", async () => {
    const state = await openState();

    expect(state).toMatch(/^[\da-f]{64}$/);
    expect(JSON.stringify(verification.rows())).not.toContain(state);
  });

  it("clears the person's expired requests", async () => {
    await openState();
    vi.advanceTimersByTime(11 * 60 * 1000);
    await openState();

    expect(verification.rows()).toHaveLength(1);
  });
});
