import { describe, expect, it } from "vitest";
import { buildSecurityPolicySnippet } from "./build-security-policy-snippet";

const ORIGIN = "https://specify.acme.com";

function readDirective(snippet: string, name: string) {
  return snippet
    .split("\n")
    .map((line) => line.replace(/;$/, "").split(" "))
    .find(([first]) => first === name);
}

describe("buildSecurityPolicySnippet", () => {
  it.each(["script-src", "connect-src", "img-src"])(
    "allows the dashboard in %s",
    (name) => {
      expect(
        readDirective(buildSecurityPolicySnippet(ORIGIN, null), name),
      ).toContain(ORIGIN);
    },
  );

  it("allows the voice server when there is one", () => {
    const voice = "wss://voice.acme.com";
    expect(
      readDirective(buildSecurityPolicySnippet(ORIGIN, voice), "connect-src"),
    ).toEqual(["connect-src", ORIGIN, voice]);
    expect(
      readDirective(buildSecurityPolicySnippet(ORIGIN, null), "connect-src"),
    ).toEqual(["connect-src", ORIGIN]);
  });

  it.each(["frame-src", "frame-ancestors"])(
    "lets the site frame itself in %s",
    (name) => {
      expect(
        readDirective(buildSecurityPolicySnippet(ORIGIN, null), name),
      ).toEqual([name, "'self'"]);
    },
  );
});
