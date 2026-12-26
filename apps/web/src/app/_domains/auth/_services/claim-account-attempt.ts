import {
  checkRateLimit,
  type RateLimitAction,
} from "@/server/rate-limit/check-rate-limit";
import { createHash } from "crypto";

// Callers whose IP is unknown share one bucket rather than skip the limit.
const UNKNOWN_IP = "unknown";

// Hashed: the address may be a stranger's, and has no length limit.
const hashAddress = (email: string) =>
  createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

/**
 * Counts one use of an account form by someone who is not signed in, and
 * answers whether it may go on. `email` is the address the form sends an email
 * to, if it does: those are limited per address too, and further per client.
 */
export async function claimAccountAttempt(
  { ip, email }: { ip: string | null; email?: string },
  check: (
    key: string,
    action: RateLimitAction,
  ) => Promise<{ allowed: boolean }> = checkRateLimit,
) {
  const client = ip ?? UNKNOWN_IP;
  const checks: Array<[string, RateLimitAction]> = [[client, "account"]];
  // The address last: a client at its own limit cannot use up an address's.
  if (email !== undefined) {
    checks.push(
      [client, "account-email-ip"],
      [hashAddress(email), "account-email-address"],
    );
  }

  for (const [key, action] of checks) {
    const { allowed } = await check(key, action);
    if (!allowed) return false;
  }
  return true;
}
