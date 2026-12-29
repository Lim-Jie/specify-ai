import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { makeIdToken, makeJwks } from "./id-token-test-double";
import { verifyIdToken } from "./verify-id-token";

const NOW = new Date("2026-12-30T10:00:00.000Z");
const ISSUER = "https://auth.openai.com";
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });

const claims = {
  iss: ISSUER,
  aud: "oaiapp_1",
  exp: NOW.getTime() / 1000 + 3600,
  nonce: "a-nonce",
  sub: "user-1",
  email: "ada@acme.test",
};

const makeToken = (parts: Partial<Parameters<typeof makeIdToken>[0]> = {}) =>
  makeIdToken({ payload: claims, ...parts });

const verifyToken = (idToken: string) =>
  verifyIdToken({
    idToken,
    jwks: makeJwks(),
    issuer: ISSUER,
    audience: "oaiapp_1",
    nonce: "a-nonce",
    now: NOW,
  });

describe("verifyIdToken", () => {
  it("tells who signed in", () => {
    const person = { subject: "user-1", email: "ada@acme.test" };
    expect(verifyToken(makeToken())).toEqual(person);
    const payload = { ...claims, aud: ["oaiapp_1"] };
    expect(verifyToken(makeToken({ payload }))).toEqual(person);
  });

  it.each([
    ["another issuer", { iss: "https://auth.openai.com.evil.test" }],
    ["another client", { aud: "oaiapp_2" }],
    ["several clients", { aud: ["oaiapp_1", "oaiapp_2"] }],
    ["another attempt", { nonce: "another" }],
    ["no attempt", { nonce: undefined }],
    ["nobody", { sub: "" }],
    ["an hour ago", { exp: NOW.getTime() / 1000 - 3600 }],
  ])("refuses a token for %s", (_name, change) => {
    const payload = { ...claims, ...change };
    expect(verifyToken(makeToken({ payload }))).toBeNull();
  });

  it("refuses a token that somebody else signed", () => {
    expect(verifyToken(makeToken({ key: other.privateKey }))).toBeNull();
  });

  it("refuses a token changed after it was signed", () => {
    const [header, , signature] = makeToken().split(".");
    const payload = Buffer.from(
      JSON.stringify({ ...claims, sub: "user-2" }),
    ).toString("base64url");
    expect(verifyToken([header, payload, signature].join("."))).toBeNull();
  });

  it.each([
    ["no signature", { alg: "none", kid: "key-1" }],
    ["a shared secret", { alg: "HS256", kid: "key-1" }],
    ["an unknown key", { alg: "RS256", kid: "key-2" }],
  ])("refuses a token with %s", (_name, header) => {
    expect(verifyToken(makeToken({ header }))).toBeNull();
  });

  it.each(["", "a.b", "a.b.c", "a.b.c.d"])("refuses %j", (idToken) => {
    expect(verifyToken(idToken)).toBeNull();
  });
});
