import { LONGEST_RATE_LIMIT_WINDOW_MS } from "@/server/rate-limit/check-rate-limit";
import type { BetterAuthPlugin } from "better-auth";

/**
 * Better Auth keeps its counters in the table of `checkRateLimit`, and clears
 * rows older than the longest window it knows of. This rule matches no path: it
 * names the longest window of the app, so its counters last as long as they
 * should.
 */
export const sharedRateLimitsPlugin = {
  id: "shared-rate-limits",
  rateLimit: [
    {
      pathMatcher: () => false,
      window: LONGEST_RATE_LIMIT_WINDOW_MS / 1000,
      max: 1,
    },
  ],
} satisfies BetterAuthPlugin;
