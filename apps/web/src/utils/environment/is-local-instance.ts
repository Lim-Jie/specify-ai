import { getAppUrl } from "@/utils/url/get-app-url";
import { isCloud } from "./env";

// Parsed hostnames: URL writes an IPv6 address in brackets.
const LOCALHOST_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether this instance runs on a developer's own computer, in development:
 * the dashboard is served on localhost and is neither Cloud nor a production
 * build. Only such an instance may run Claude on a subscription, which
 * Anthropic allows for its owner's own use alone.
 */
export function isLocalInstance(): boolean {
  if (isCloud() || process.env.NODE_ENV === "production") return false;
  try {
    return LOCALHOST_HOSTNAMES.has(new URL(getAppUrl()).hostname);
  } catch {
    return false;
  }
}
