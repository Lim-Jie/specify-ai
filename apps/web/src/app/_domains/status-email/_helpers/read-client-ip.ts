/** The client's IP as the proxy in front of the app reports it, or null. */
export function readClientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return headers.get("x-real-ip")?.trim() ?? null;
}
