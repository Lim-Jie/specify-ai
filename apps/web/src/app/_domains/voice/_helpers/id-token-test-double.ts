import { generateKeyPairSync, type KeyObject, sign } from "node:crypto";

export const ID_TOKEN_KEYS = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

type TokenParts = {
  payload: Record<string, unknown>;
  header?: Record<string, unknown>;
  key?: KeyObject;
};

/**
 * An OpenID Connect ID token as an issuer would sign it, and as one would not.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */
export function makeIdToken({
  payload,
  header = { alg: "RS256", kid: "key-1" },
  key = ID_TOKEN_KEYS.privateKey,
}: TokenParts) {
  const content = `${encode(header)}.${encode(payload)}`;
  const signature = sign("RSA-SHA256", Buffer.from(content), key);
  return `${content}.${signature.toString("base64url")}`;
}

/** The issuer's list of public keys. */
export function makeJwks() {
  const jwk = ID_TOKEN_KEYS.publicKey.export({ format: "jwk" });
  return { keys: [{ ...jwk, kty: "RSA", kid: "key-1" }] };
}
