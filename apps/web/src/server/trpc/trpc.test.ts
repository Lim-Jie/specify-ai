import { describe, expect, it, vi } from "vitest";
import type { Context } from "./context";
import { appRouter } from "./routers/_app";
import { createCallerFactory } from "./trpc";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const signedOut = createCallerFactory(appRouter)({ session: null } as Context);

describe("protectedProcedure", () => {
  it("lets no signed-out caller connect Trello or read how it can be", async () => {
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
});
