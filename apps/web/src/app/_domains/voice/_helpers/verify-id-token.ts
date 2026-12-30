import { createPublicKey, type JsonWebKey, verify } from "node:crypto";
import { z } from "zod";

/** Clocks differ, and a token is seconds old when it arrives. */
const CLOCK_SKEW_S = 60;

const HeaderSchema = z.object({ alg: z.literal("RS256"), kid: z.string() });

const ClaimsSchema = z.object({
  iss: z.string(),
  aud: z.union([z.string(), z.tuple([z.string()]).transform(([aud]) => aud)]),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1),
  email: z.string().optional().catch(undefined),
});

/** The public keys of an issuer, as its JWKS lists them. */
export const JwksSchema = z.object({
  keys: z.array(z.looseObject({ kty: z.string(), kid: z.string().optional() })),
});
type Jwks = z.infer<typeof JwksSchema>;

type VerifyIdTokenInput = {
  idToken: string;
  jwks: Jwks;
  issuer: string;
  audience: string;
  nonce: string;
  now: Date;
};

/**
 * Who an OpenID Connect ID token says has signed in, or null unless the issuer
 * signed it, for this client, for this attempt, and it has not expired.
 */
export function verifyIdToken({
  idToken,
  jwks,
  issuer,
  audience,
  nonce,
  now,
}: VerifyIdTokenInput): { subject: string; email: string | null } | null {
  const [header, payload, signature, ...rest] = idToken.split(".");
  if (!header || !payload || !signature || rest.length > 0) return null;

  // The algorithm is fixed: a token cannot pick a weaker one, or none.
  const { data: head } = HeaderSchema.safeParse(readPart(header));
  const key = jwks.keys.find(
    ({ kid, kty }) => kty === "RSA" && kid === head?.kid,
  );
  if (!head || !key) return null;
  if (!isSigned({ content: `${header}.${payload}`, signature, key })) {
    return null;
  }

  const { data: claims } = ClaimsSchema.safeParse(readPart(payload));
  if (
    claims?.iss !== issuer ||
    claims.aud !== audience ||
    claims.nonce !== nonce ||
    claims.exp + CLOCK_SKEW_S <= now.getTime() / 1000
  ) {
    return null;
  }
  return { subject: claims.sub, email: claims.email ?? null };
}

function readPart(part: string): unknown {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function isSigned({
  content,
  signature,
  key,
}: {
  content: string;
  signature: string;
  key: JsonWebKey;
}) {
  try {
    return verify(
      "RSA-SHA256",
      Buffer.from(content),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return false;
  }
}
