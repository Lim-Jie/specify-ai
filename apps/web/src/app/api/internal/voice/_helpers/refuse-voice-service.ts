import { createHash, timingSafeEqual } from "node:crypto";

/**
 * The refusal of a request that does not carry the voice agent's secret, or
 * null when it does. `secret` is the `VOICE_SERVICE_SECRET` of this instance.
 */
export function refuseVoiceService(
  headers: Headers,
  secret: string | undefined,
): Response | null {
  if (!secret) {
    return Response.json(
      { error: "VOICE_SERVICE_SECRET is not set on the web app." },
      { status: 503 },
    );
  }

  const given = headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

// Hashing gives both sides one length, which `timingSafeEqual` needs.
function digest(value: string) {
  return createHash("sha256").update(value).digest();
}
