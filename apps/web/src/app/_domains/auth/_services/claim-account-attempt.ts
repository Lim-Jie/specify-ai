import { checkRateLimits } from "@/server/rate-limit/check-rate-limits";
import { createHash } from "crypto";

// Hashed: the address may be a stranger's.
const hashAddress = (email: string) =>
  createHash("sha256").update(email.toLowerCase()).digest("hex");

/**
 * Counts one use of an account form by someone who is not signed in, and
 * answers whether it may go on. `email` is the address the form sends an email
 * to, if it does, which has limits of its own.
 */
export function claimAccountAttempt({
  ip,
  email,
}: {
  ip: string;
  email?: string;
}) {
  if (email === undefined) return checkRateLimits([[ip, "account"]]);

  const address = hashAddress(email);
  return checkRateLimits([
    [ip, "account"],
    [ip, "account-email-ip"],
    [`${address}:${ip}`, "account-email-repeat"],
    [address, "account-email-address"],
  ]);
}
