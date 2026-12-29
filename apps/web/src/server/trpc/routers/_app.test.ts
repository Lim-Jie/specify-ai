import { describe, expect, it, vi } from "vitest";
import type { Context } from "../context";
import { createCallerFactory } from "../trpc";
import { appRouter } from "./_app";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const createCaller = createCallerFactory(appRouter);

describe("appRouter", () => {
  it("lets no signed-out caller edit or delete a Feedback", async () => {
    const signedOut = createCaller({ session: null } as Context);
    const { feedback } = signedOut.authenticated.projects;

    await expect(
      feedback.updateText({
        feedbackId: "feedback_1",
        previousText: "Before",
        title: "After",
        description: "",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      feedback.delete({ feedbackId: "feedback_1" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("lets no signed-out caller connect Jira or read how it can be", async () => {
    const signedOut = createCaller({ session: null } as Context);
    const { jira } = signedOut.authenticated.integrations;

    await expect(
      jira.submitApiToken({
        siteAddress: "acme.atlassian.net",
        email: "bot@acme.com",
        apiToken: "made-up-api-token",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(jira.getConnectionOptions()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});
