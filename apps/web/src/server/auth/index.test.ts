import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BETTER_AUTH_URL = "https://app.test";
  process.env.BETTER_AUTH_SECRET = "a-secret-of-this-test-long-enough-1234";
});

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("next/server", () => ({ after: () => undefined }));

const { auth } = await import(".");

// Each of them has a rule that Better Auth does not know.
const DASHBOARD_ONLY_PATHS = [
  "/organization/create",
  "/organization/invite-member",
  "/organization/update-member-role",
  "/delete-user",
  "/admin/remove-user",
];

describe("the addresses under /api/auth", () => {
  it.each(DASHBOARD_ONLY_PATHS)("leave %s to the dashboard", async (path) => {
    const response = await auth.handler(
      new Request(`https://app.test/api/auth${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://app.test",
        },
        body: "{}",
      }),
    );

    expect(response.status).toBe(404);
  });

  // A misspelled path would answer 404 too.
  it("names only paths that Better Auth has", () => {
    const paths = Object.values(auth.api).map((endpoint) =>
      "path" in endpoint ? endpoint.path : undefined,
    );

    expect(paths).toEqual(expect.arrayContaining(DASHBOARD_ONLY_PATHS));
  });
});
