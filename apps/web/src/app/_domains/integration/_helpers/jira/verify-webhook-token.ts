import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

import { IntegrationConfigurationError } from "../../_services/integration-configuration-error";

// The JWT algorithms keyed by a shared secret. Pinning the list keeps a token
// from choosing `none` or a public-key algorithm for itself.
const HMAC_DIGESTS: Record<string, string> = {
  HS256: "sha256",
  HS384: "sha384",
  HS512: "sha512",
};

// Allowance for clock differences between Atlassian and this server.
const CLOCK_SKEW_SECONDS = 60;

const HeaderSchema = z.object({ alg: z.string() });

// Atlassian documents the signature only, so each claim is checked when the
// token carries it rather than required.
const ClaimsSchema = z.object({
  exp: z.number().optional(),
  nbf: z.number().optional(),
  context: z.object({ cloudId: z.string().optional() }).optional(),
});

function decodeSegment<T>(segment: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(
      JSON.parse(Buffer.from(segment, "base64url").toString("utf8")),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Atlassian sends each webhook of an OAuth 2.0 app with a bearer JWT in the
 * Authorization header, signed with the app's client secret. A token that is
 * missing, signed with another key, expired, or issued for another Jira site
 * than the Installation's is refused.
 */
export function verifyJiraWebhookToken(
  authorizationHeader: string | null,
  cloudId: string,
  nowMs = Date.now(),
): boolean {
  const token = /^Bearer\s+(\S+)$/i.exec(authorizationHeader ?? "")?.[1];
  if (!token) return false;

  const secret = process.env.JIRA_CLIENT_SECRET;
  if (!secret) {
    throw new IntegrationConfigurationError(
      "JIRA_CLIENT_SECRET is not set. Configure it in .env.local with the secret of your OAuth 2.0 app in the Atlassian developer console.",
    );
  }

  const [encodedHeader, encodedClaims, signature, ...rest] = token.split(".");
  if (!encodedHeader || !encodedClaims || !signature || rest.length > 0) {
    return false;
  }

  const header = decodeSegment(encodedHeader, HeaderSchema);
  const digest = header ? HMAC_DIGESTS[header.alg] : undefined;
  if (!digest) return false;

  const expected = Buffer.from(
    createHmac(digest, secret)
      .update(`${encodedHeader}.${encodedClaims}`, "utf8")
      .digest("base64url"),
  );
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return false;
  }

  const claims = decodeSegment(encodedClaims, ClaimsSchema);
  if (!claims) return false;

  const nowSeconds = nowMs / 1000;
  if (
    claims.exp !== undefined &&
    claims.exp + CLOCK_SKEW_SECONDS < nowSeconds
  ) {
    return false;
  }
  if (
    claims.nbf !== undefined &&
    claims.nbf - CLOCK_SKEW_SECONDS > nowSeconds
  ) {
    return false;
  }

  // One client secret signs the webhooks of every site, so a token captured
  // from one site must not be replayed to another site's address.
  const tokenCloudId = claims.context?.cloudId;
  return tokenCloudId === undefined || tokenCloudId === cloudId;
}
