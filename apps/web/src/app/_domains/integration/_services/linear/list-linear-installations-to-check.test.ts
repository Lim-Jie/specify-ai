import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const { listLinearInstallationsToCheck } =
  await import("./list-linear-installations-to-check");

type Db = NonNullable<Parameters<typeof listLinearInstallationsToCheck>[1]>;

const now = new Date("2026-01-01T10:00:00.000Z");

async function readCondition() {
  const findMany = vi
    .fn<(query: { where: object }) => Promise<[]>>()
    .mockResolvedValue([]);
  await listLinearInstallationsToCheck({ now }, {
    linearInstallation: { findMany },
  } as unknown as Db);
  return findMany.mock.calls[0]?.[0].where;
}

function runAt(baseUrl: string, signingSecret: string) {
  vi.stubEnv("BETTER_AUTH_URL", baseUrl);
  vi.stubEnv("LINEAR_WEBHOOK_SIGNING_SECRET", signingSecret);
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false"));
afterEach(() => vi.unstubAllEnvs());

describe("listLinearInstallationsToCheck", () => {
  it("checks only API keys where webhooks bring the changes of the app", async () => {
    runAt("https://feedback.example.com", "secret");

    await expect(readCondition()).resolves.toMatchObject({
      connectedWith: "api_key",
    });
  });

  it.each([
    ["the address is not public", "http://localhost:3000", "secret"],
    ["webhooks are not set up", "https://feedback.example.com", ""],
  ])("checks every connection when %s", async (_, baseUrl, secret) => {
    runAt(baseUrl, secret);

    await expect(readCondition()).resolves.not.toHaveProperty("connectedWith");
  });

  it("leaves out what is refused, paused or linked to nothing", async () => {
    runAt("http://localhost:3000", "");

    await expect(readCondition()).resolves.toEqual({
      healthState: "connected",
      projectLinks: { some: {} },
      OR: [
        { issueChecksPausedUntil: null },
        { issueChecksPausedUntil: { lte: now } },
      ],
    });
  });
});
