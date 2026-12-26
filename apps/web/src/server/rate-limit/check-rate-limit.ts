import "server-only";

import { prisma } from "@workspace/db";
import crypto from "crypto";

type RateLimitConfig = {
  /** Max requests allowed within the window */
  max: number;
  /** Window duration in milliseconds */
  windowMs: number;
};

const RATE_LIMITS = {
  // An abuse backstop shared by every Reviewer of a Project; the plan's
  // Feedback limit is the real ceiling. Sized for a live review session.
  submit: { max: 500, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // The files that follow a submit, per Reviewer: room for a Screenshot, a
  // Recording and one retry after every submit the limit above allows.
  attach: { max: 1500, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // Per Reviewer, so one Reviewer's open tabs cannot hide the Widget from the
  // others. A widget config read without a Reviewer token counts per Project.
  read: { max: 1000, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // Comments and their deletion, per Reviewer: a conversation on a few
  // items, not a flood.
  comment: { max: 60, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // Opening and ending conversations. A session reopens on every page load.
  voice: { max: 600, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // Wrong PINs, per Project. A PIN has four characters, so this is what keeps
  // it from being guessed: a right one is given back with `refundRateLimit`.
  pin: { max: 20, windowMs: 3_600_000 } satisfies RateLimitConfig,
  // Agent ceilings are plan-tiered (see AGENT_API_RATE_LIMITS); the `max` here
  // is only a fallback and is overridden per request via `overrideMax`.
  "agent:read": { max: 1000, windowMs: 3_600_000 } satisfies RateLimitConfig,
  "agent:write": { max: 120, windowMs: 3_600_000 } satisfies RateLimitConfig,
  trpc: { max: 300, windowMs: 60_000 } satisfies RateLimitConfig,
  // Public Testimonial request procedures, keyed by the request token. A User
  // needs a handful of calls; the ceiling only stops a leaked token being
  // hammered.
  "testimonial-token": {
    max: 30,
    windowMs: 3_600_000,
  } satisfies RateLimitConfig,
  // The account forms of someone who is not signed in, per client IP. Each one
  // hashes a password or looks an account up; an office shares one IP.
  account: { max: 30, windowMs: 60_000 } satisfies RateLimitConfig,
  // The account emails, which may go to a stranger: a ceiling for each client
  // IP, for that client and one address, and for the address. The last is above
  // the second, so one client cannot use up what an address may get.
  "account-email-ip": {
    max: 60,
    windowMs: 3_600_000,
  } satisfies RateLimitConfig,
  "account-email-repeat": {
    max: 10,
    windowMs: 3_600_000,
  } satisfies RateLimitConfig,
  "account-email-address": {
    max: 30,
    windowMs: 3_600_000,
  } satisfies RateLimitConfig,
  // Confirmation emails for a status email address. The address may be a
  // stranger's, so each one gets few, and a Project and a client IP a ceiling
  // that stops someone mailing a list of strangers through it.
  "status-email-address": {
    max: 3,
    windowMs: 86_400_000,
  } satisfies RateLimitConfig,
  "status-email-project": {
    max: 50,
    windowMs: 86_400_000,
  } satisfies RateLimitConfig,
  "status-email-ip": { max: 10, windowMs: 3_600_000 } satisfies RateLimitConfig,
} as const;

export type RateLimitAction = keyof typeof RATE_LIMITS;

export const LONGEST_RATE_LIMIT_WINDOW_MS = Math.max(
  ...Object.values(RATE_LIMITS).map(({ windowMs }) => windowMs),
);

function getRateLimitKey(bucketKey: string, action: RateLimitAction) {
  return `v1:${action}:${bucketKey}`;
}

export type RateLimitResult = {
  allowed: boolean;
  /** Effective ceiling applied (after any plan override) */
  limit: number;
  /** Requests left in the current window (0 when blocked) */
  remaining: number;
  /** Epoch ms when the current window expires */
  resetAt: number;
  /** Seconds to wait before retrying (0 when allowed) */
  retryAfterSeconds: number;
};

/**
 * Checks rate limit per bucket key (project id, org id, or user id) for a given
 * action. The increment is atomic: a single conditional upsert decides reset
 * vs. increment vs. block, so concurrent callers (e.g. parallel agent writes)
 * can't both slip past the ceiling. Fixed window anchored at the first request
 * — `lastRequest` stores the window start and only moves on reset.
 *
 * `overrideMax` lets callers supply a per-request ceiling (used for plan-tiered
 * agent limits) while reusing the action's window.
 */
export async function checkRateLimit(
  bucketKey: string,
  action: RateLimitAction,
  overrideMax?: number,
): Promise<RateLimitResult> {
  const { max: defaultMax, windowMs } = RATE_LIMITS[action];
  const max = overrideMax ?? defaultMax;
  const key = getRateLimitKey(bucketKey, action);
  const now = Date.now();
  const windowStart = now - windowMs;
  const id = crypto.randomUUID();

  const rows = await prisma.$queryRaw<{ count: number; lastRequest: bigint }[]>`
    INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest")
    VALUES (${id}, ${key}, 1, ${BigInt(now)})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "rateLimit"."lastRequest" < ${BigInt(windowStart)} THEN 1
        ELSE "rateLimit"."count" + 1
      END,
      "lastRequest" = CASE
        WHEN "rateLimit"."lastRequest" < ${BigInt(windowStart)} THEN ${BigInt(now)}
        ELSE "rateLimit"."lastRequest"
      END
    RETURNING "count", "lastRequest";
  `;

  const row = rows[0];
  if (!row) {
    // The upsert always returns the affected row; this is unreachable and only
    // narrows the type. Fail open rather than block a legitimate caller.
    return {
      allowed: true,
      limit: max,
      remaining: max - 1,
      resetAt: now + windowMs,
      retryAfterSeconds: 0,
    };
  }
  const count = Number(row.count);
  const windowAnchor = Number(row.lastRequest);
  const resetAt = windowAnchor + windowMs;
  const allowed = count <= max;

  return {
    allowed,
    limit: max,
    remaining: Math.max(0, max - count),
    resetAt,
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

/**
 * Gives one request back, for a limit that counts failures only. Counting first
 * and refunding after keeps requests sent at once from slipping past the limit.
 */
export async function refundRateLimit(
  bucketKey: string,
  action: RateLimitAction,
) {
  await prisma.rateLimit.updateMany({
    where: { key: getRateLimitKey(bucketKey, action), count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
}
