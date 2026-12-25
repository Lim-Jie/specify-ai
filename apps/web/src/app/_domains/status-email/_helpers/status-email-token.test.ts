import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONFIRMATION_TOKEN_TTL_MS,
  createStatusEmailToken,
  hashEmail,
  readStatusEmailToken,
} from "./status-email-token";

beforeEach(() => vi.stubEnv("BETTER_AUTH_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

const NOW = Date.UTC(2026, 11, 25);

describe("status email tokens", () => {
  it("names the Reviewer and a hash of the address, never the address", () => {
    const token = createStatusEmailToken({
      purpose: "confirm",
      reviewerId: "reviewer_1",
      email: " Client@Example.com ",
      now: NOW,
    });

    expect(token).not.toContain("example");
    expect(
      Buffer.from(token.split(".")[0]!, "base64url").toString(),
    ).not.toContain("example");
    expect(readStatusEmailToken(token, "confirm", NOW)).toEqual({
      reviewerId: "reviewer_1",
      emailHash: hashEmail("client@example.com"),
    });
  });

  it("refuses a confirmation token once it expired", () => {
    const token = createStatusEmailToken({
      purpose: "confirm",
      reviewerId: "reviewer_1",
      email: "client@example.com",
      now: NOW,
    });

    expect(
      readStatusEmailToken(
        token,
        "confirm",
        NOW + CONFIRMATION_TOKEN_TTL_MS + 1,
      ),
    ).toBeNull();
  });

  it("keeps an unsubscribe token working for good", () => {
    const token = createStatusEmailToken({
      purpose: "unsubscribe",
      reviewerId: "reviewer_1",
      email: "client@example.com",
      now: NOW,
    });

    expect(
      readStatusEmailToken(token, "unsubscribe", NOW + 365 * 86_400_000),
    ).not.toBeNull();
  });

  it("refuses a token of the other kind, a forged one and a tampered one", () => {
    const token = createStatusEmailToken({
      purpose: "unsubscribe",
      reviewerId: "reviewer_1",
      email: "client@example.com",
    });
    const [body, signature] = token.split(".") as [string, string];
    const forged = Buffer.from(
      JSON.stringify({
        purpose: "confirm",
        reviewerId: "reviewer_2",
        emailHash: "x",
        expiresAt: Date.now() + 1000,
      }),
    ).toString("base64url");

    expect(readStatusEmailToken(token, "confirm")).toBeNull();
    expect(
      readStatusEmailToken(`${forged}.${signature}`, "confirm"),
    ).toBeNull();
    expect(
      readStatusEmailToken(`${body}.x${signature}`, "unsubscribe"),
    ).toBeNull();
    expect(readStatusEmailToken("garbage", "unsubscribe")).toBeNull();
  });

  it("refuses a token signed under another secret", () => {
    const token = createStatusEmailToken({
      purpose: "unsubscribe",
      reviewerId: "reviewer_1",
      email: "client@example.com",
    });
    vi.stubEnv("BETTER_AUTH_SECRET", "rotated");

    expect(readStatusEmailToken(token, "unsubscribe")).toBeNull();
  });
});
