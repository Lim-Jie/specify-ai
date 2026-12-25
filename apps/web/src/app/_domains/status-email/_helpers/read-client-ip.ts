/**
 * The client's IP as the proxy in front of the app reports it, or null. The
 * proxy's own `x-real-ip` first; else the last `x-forwarded-for` entry, the one
 * the nearest proxy appended, since a client writes any entry before it.
 */
export function readClientIp(headers: Headers) {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return forwarded?.at(-1) ?? null;
}
