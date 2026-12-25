import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

import { requireEnv } from "@/utils/environment/require-env";

/** What a link in a status email does: confirm the address, or stop the emails. */
export type StatusEmailTokenPurpose = "confirm" | "unsubscribe";

/** A confirmation link opens for two days, the time to find it in an inbox. */
export const CONFIRMATION_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

type TokenPayload = {
  purpose: StatusEmailTokenPurpose;
  reviewerId: string;
  /** A hash of the address: the link works only while the address is the same. */
  emailHash: string;
  /** Epoch ms; absent on an unsubscribe link, which works for good. */
  expiresAt?: number;
};

// Derived from the auth secret, like the screenshot link key, under a purpose
// of its own so a token of one kind never verifies as the other.
function getTokenKey() {
  return Buffer.from(
    hkdfSync(
      "sha256",
      requireEnv("BETTER_AUTH_SECRET", process.env.BETTER_AUTH_SECRET),
      "",
      "specify:status-email-link",
      32,
    ),
  );
}

/** The form an address is compared in: trimmed and lowercased. */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * A keyed hash of the address, so a link names the address without carrying
 * it, and a list of candidate addresses cannot be tested against a link.
 */
export function hashEmail(email: string) {
  return createHmac("sha256", getTokenKey())
    .update(`email:${normalizeEmail(email)}`)
    .digest("base64url");
}

function sign(body: string) {
  return createHmac("sha256", getTokenKey()).update(body).digest("base64url");
}

export function createStatusEmailToken({
  purpose,
  reviewerId,
  email,
  now = Date.now(),
}: {
  purpose: StatusEmailTokenPurpose;
  reviewerId: string;
  email: string;
  now?: number;
}) {
  const payload: TokenPayload = {
    purpose,
    reviewerId,
    emailHash: hashEmail(email),
    ...(purpose === "confirm" && {
      expiresAt: now + CONFIRMATION_TOKEN_TTL_MS,
    }),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** The Reviewer and address hash a token names, or null when it is forged, of another kind or expired. */
export function readStatusEmailToken(
  token: string,
  purpose: StatusEmailTokenPurpose,
  now = Date.now(),
) {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(body));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  let payload: Partial<TokenPayload>;
  try {
    payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Partial<TokenPayload>;
  } catch {
    return null;
  }
  if (
    payload.purpose !== purpose ||
    typeof payload.reviewerId !== "string" ||
    typeof payload.emailHash !== "string"
  ) {
    return null;
  }
  if (purpose === "confirm") {
    if (typeof payload.expiresAt !== "number" || payload.expiresAt < now) {
      return null;
    }
  }
  return { reviewerId: payload.reviewerId, emailHash: payload.emailHash };
}
