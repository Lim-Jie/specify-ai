import type { prisma } from "@workspace/db";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const { listUnwatchedTrelloLinks } =
  await import("./list-unwatched-trello-links");

async function conditionsOn(baseUrl: string) {
  vi.stubEnv("TRELLO_WEBHOOK_BASE_URL", "");
  vi.stubEnv("BETTER_AUTH_URL", baseUrl);
  const findMany = vi.fn().mockResolvedValue([]);
  await listUnwatchedTrelloLinks({}, {
    projectTrelloLink: { findMany },
  } as unknown as typeof prisma);
  const [[args]] = findMany.mock.calls as [[{ where: object }]];
  return args.where;
}

describe("listUnwatchedTrelloLinks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("leaves the links with a webhook to Trello on a public server", async () => {
    await expect(conditionsOn("https://specify.example.com")).resolves.toEqual({
      trelloInstallation: { id: undefined, healthState: "connected" },
      webhookId: null,
      feedbackIssueLinks: { some: {} },
    });
  });

  it.each(["http://localhost:3000", "https://10.0.0.4", "http://example.com"])(
    "takes every link of a connected Installation on %s",
    async (baseUrl) => {
      await expect(conditionsOn(baseUrl)).resolves.not.toHaveProperty(
        "webhookId",
      );
    },
  );
});
