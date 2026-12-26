import {
  checkRateLimit,
  refundRateLimit,
  type RateLimitAction,
} from "./check-rate-limit";

export type RateLimiter = {
  check: (
    bucketKey: string,
    action: RateLimitAction,
  ) => Promise<{ allowed: boolean }>;
  refund: (bucketKey: string, action: RateLimitAction) => Promise<void>;
};

const RATE_LIMITER: RateLimiter = {
  check: checkRateLimit,
  refund: refundRateLimit,
};

/**
 * Counts one request against several limits in turn, and answers whether all of
 * them allow it. The first one spent refuses it and gives back what those
 * before it counted, so list a caller's own limits before the ones it shares.
 */
export async function checkRateLimits(
  checks: Array<[bucketKey: string, action: RateLimitAction]>,
  limiter: RateLimiter = RATE_LIMITER,
) {
  for (const [index, [key, action]] of checks.entries()) {
    const { allowed } = await limiter.check(key, action);
    if (allowed) continue;

    await Promise.all(
      checks
        .slice(0, index)
        .map(([passedKey, passedAction]) =>
          limiter.refund(passedKey, passedAction),
        ),
    );
    return false;
  }
  return true;
}
