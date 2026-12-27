import { isIP, isIPv6 } from "node:net";

/**
 * The client's IP as the proxy in front of the app reports it. The proxy's own
 * `x-real-ip` first; else the last `x-forwarded-for` entry, the one the nearest
 * proxy appended, since a client writes any entry before it. Clients whose IP
 * is unknown share one name, so they share a limit rather than skip it.
 */
export function readClientIp(headers: Headers) {
  const ip = [
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",").at(-1),
  ]
    .map((entry) => entry?.trim() ?? "")
    .find((entry) => isIP(entry) !== 0);
  if (!ip) return "unknown";
  return isIPv6(ip) ? readIpv6Network(ip) : ip;
}

/** The /64 of an address: one customer has all of it, so it is one client. */
function readIpv6Network(ip: string) {
  // An IPv4 address, as a socket that listens on both writes it.
  if (/^::ffff:/i.test(ip)) return ip.toLowerCase();

  const [head = "", tail] = ip.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail?.split(":").filter(Boolean) ?? [];
  const zeros = Array<string>(Math.max(0, 8 - left.length - right.length));
  const network = [...left, ...zeros.fill("0"), ...right]
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16));
  return `${network.join(":")}::/64`;
}
