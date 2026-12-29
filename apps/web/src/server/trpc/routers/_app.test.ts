import { describe, expect, it, vi } from "vitest";
import type { Context } from "../context";
import { createCallerFactory } from "../trpc";
import { appRouter } from "./_app";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const createCaller = createCallerFactory(appRouter);

describe("appRouter", () => {
  it("lets no signed-out caller connect Trello or read how it can be", async () => {
    const signedOut = createCaller({ session: null } as Context);
    const { trello } = signedOut.authenticated.integrations;

    await expect(
      trello.createKeyConnection({
        apiKey: "0123456789abcdef0123456789abcdef",
        token: "ATTAfake",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(trello.getSetUp()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(trello.getInstallation()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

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
});
