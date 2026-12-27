import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const confirmReviewerEmail = vi.fn();
vi.mock("@/app/_domains/status-email/_services/confirm-reviewer-email", () => ({
  confirmReviewerEmail,
}));

const { POST } = await import("./route");

const ROUTE_URL = "https://app.test/api/email/confirm";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BASE_URL", "https://app.test");
  confirmReviewerEmail.mockResolvedValue({ confirmed: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/email/confirm", () => {
  it("confirms the address the token names", async () => {
    const response = await POST(
      new NextRequest(ROUTE_URL, {
        method: "POST",
        body: new URLSearchParams({ token: "token_1" }),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(/result=confirmed$/);
    expect(confirmReviewerEmail).toHaveBeenCalledWith({ token: "token_1" });
  });

  it("takes a body that is no form for an invalid link", async () => {
    const response = await POST(
      new NextRequest(ROUTE_URL, { method: "POST", body: "token_1" }),
    );

    expect(response.headers.get("location")).toMatch(/result=invalid$/);
    expect(confirmReviewerEmail).not.toHaveBeenCalled();
  });

  it.each(oversizedBodies(64 * 1024))(
    "refuses a form above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await POST(
        new NextRequest(ROUTE_URL, { method: "POST", ...oversized() }),
      );

      expect(response.status).toBe(413);
      expect(confirmReviewerEmail).not.toHaveBeenCalled();
    },
  );
});
