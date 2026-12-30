import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/inngest", () => ({ inngest: { send: vi.fn() } }));

const { listJiraInstallationsToCheck } =
  await import("./list-jira-installations-to-check");

type Db = NonNullable<Parameters<typeof listJiraInstallationsToCheck>[1]>;

const NOW = new Date("2026-06-01T12:00:00Z");

function list() {
  const findMany = vi.fn().mockResolvedValue([
    { id: "with_token", connectionMethod: "api_token" },
    { id: "with_oauth", connectionMethod: "oauth" },
  ]);
  const db = { jiraInstallation: { findMany } } as unknown as Db;
  return { findMany, ids: listJiraInstallationsToCheck(NOW, db) };
}

beforeEach(() => vi.stubEnv("JIRA_WEBHOOK_BASE_URL", ""));
afterEach(() => vi.unstubAllEnvs());

describe("listJiraInstallationsToCheck", () => {
  it("checks only API token connections where Jira can reach the server", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");

    await expect(list().ids).resolves.toEqual(["with_token"]);
  });

  it("checks OAuth connections as well where it cannot", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

    await expect(list().ids).resolves.toEqual(["with_token", "with_oauth"]);
  });

  it("asks for healthy connections with issues whose rest is over", async () => {
    const { findMany, ids } = list();
    await ids;

    expect(findMany.mock.calls[0]![0]).toMatchObject({
      where: {
        healthState: "connected",
        projectLinks: { some: { feedbackIssueLinks: { some: {} } } },
        OR: [{ nextIssueCheckAt: null }, { nextIssueCheckAt: { lte: NOW } }],
      },
    });
  });
});
