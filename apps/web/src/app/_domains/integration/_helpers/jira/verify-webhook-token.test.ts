import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IntegrationConfigurationError } from "../../_services/integration-configuration-error";
import { verifyJiraWebhookToken } from "./verify-webhook-token";

const SECRET = "jira-client-secret";
const CLOUD_ID = "cloud-1";
const NOW_MS = Date.parse("2026-06-01T12:00:00.000Z");
const NOW_SECONDS = NOW_MS / 1000;

function encode(part: unknown) {
  return Buffer.from(JSON.stringify(part)).toString("base64url");
}

function sign(
  claims: Record<string, unknown>,
  { alg = "HS256", digest = "sha256", secret = SECRET } = {},
) {
  const unsigned = `${encode({ alg, typ: "JWT" })}.${encode(claims)}`;
  const signature = createHmac(digest, secret)
    .update(unsigned)
    .digest("base64url");
  return `Bearer ${unsigned}.${signature}`;
}

const VALID_CLAIMS = {
  iss: "jira-client-id",
  iat: NOW_SECONDS - 5,
  exp: NOW_SECONDS + 175,
  context: { cloudId: CLOUD_ID },
};

describe("verifyJiraWebhookToken", () => {
  beforeEach(() => {
    vi.stubEnv("JIRA_CLIENT_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts a token signed with the client secret for the Installation's site", () => {
    expect(verifyJiraWebhookToken(sign(VALID_CLAIMS), CLOUD_ID, NOW_MS)).toBe(
      true,
    );
  });

  it("accepts the other HMAC algorithms keyed by the same secret", () => {
    const token = sign(VALID_CLAIMS, { alg: "HS512", digest: "sha512" });

    expect(verifyJiraWebhookToken(token, CLOUD_ID, NOW_MS)).toBe(true);
  });

  it("accepts a token that names no site and no expiry", () => {
    expect(verifyJiraWebhookToken(sign({}), CLOUD_ID, NOW_MS)).toBe(true);
  });

  it("allows a minute of clock difference around the expiry", () => {
    const token = sign({ ...VALID_CLAIMS, exp: NOW_SECONDS - 30 });

    expect(verifyJiraWebhookToken(token, CLOUD_ID, NOW_MS)).toBe(true);
  });

  it.each([
    ["no header", null],
    ["a header that is not a bearer token", "Basic dXNlcjpwYXNz"],
    ["a bearer value that is not a JWT", "Bearer abc.def"],
    ["a signature by another secret", sign(VALID_CLAIMS, { secret: "other" })],
    [
      "a token that names its own algorithm as none",
      `Bearer ${encode({ alg: "none" })}.${encode(VALID_CLAIMS)}.`,
    ],
    ["an expired token", sign({ ...VALID_CLAIMS, exp: NOW_SECONDS - 120 })],
    [
      "a token not valid yet",
      sign({ ...VALID_CLAIMS, nbf: NOW_SECONDS + 120 }),
    ],
    [
      "a token issued for another site",
      sign({ ...VALID_CLAIMS, context: { cloudId: "cloud-2" } }),
    ],
  ])("refuses %s", (_, header) => {
    expect(verifyJiraWebhookToken(header, CLOUD_ID, NOW_MS)).toBe(false);
  });

  it("refuses a token whose claims were changed after signing", () => {
    const [header, , signature] = sign(VALID_CLAIMS)
      .replace("Bearer ", "")
      .split(".");
    const forged = `Bearer ${header}.${encode({ ...VALID_CLAIMS, exp: NOW_SECONDS + 99_999 })}.${signature}`;

    expect(verifyJiraWebhookToken(forged, CLOUD_ID, NOW_MS)).toBe(false);
  });

  it("reports a missing client secret as configuration, not as a forged token", () => {
    vi.stubEnv("JIRA_CLIENT_SECRET", "");

    expect(() =>
      verifyJiraWebhookToken(sign(VALID_CLAIMS), CLOUD_ID, NOW_MS),
    ).toThrow(IntegrationConfigurationError);
  });
});
