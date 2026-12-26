import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const unsubscribeReviewerEmail = vi.fn();
vi.mock(
  "@/app/_domains/status-email/_services/unsubscribe-reviewer-email",
  () => ({ unsubscribeReviewerEmail }),
);

const { POST } = await import("./route");

const ROUTE_URL = "https://app.test/api/email/unsubscribe";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BASE_URL", "https://app.test");
  unsubscribeReviewerEmail.mockResolvedValue({ unsubscribed: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/email/unsubscribe", () => {
  it("answers a mail client, which sends the token in the address", async () => {
    const response = await POST(
      new NextRequest(`${ROUTE_URL}?token=token_1`, {
        method: "POST",
        body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(unsubscribeReviewerEmail).toHaveBeenCalledWith({ token: "token_1" });
  });

  it("sends the button of the page back to the page", async () => {
    const response = await POST(
      new NextRequest(ROUTE_URL, {
        method: "POST",
        body: new URLSearchParams({ token: "token_1" }),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(/result=unsubscribed$/);
    expect(unsubscribeReviewerEmail).toHaveBeenCalledWith({ token: "token_1" });
  });

  it.each(oversizedBodies(64 * 1024))(
    "refuses a form above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await POST(
        new NextRequest(ROUTE_URL, { method: "POST", ...oversized() }),
      );

      expect(response.status).toBe(413);
      expect(unsubscribeReviewerEmail).not.toHaveBeenCalled();
    },
  );
});
