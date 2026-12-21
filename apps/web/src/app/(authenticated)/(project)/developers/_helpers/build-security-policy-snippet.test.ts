import { describe, expect, it } from "vitest";
import { buildSecurityPolicySnippet } from "./build-security-policy-snippet";

describe("buildSecurityPolicySnippet", () => {
  it("allows the dashboard for scripts, requests and pictures", () => {
    const directives = buildSecurityPolicySnippet("https://specify.acme.com")
      .split("\n")
      .map((line) => line.replace(/;$/, "").split(" "));

    for (const name of ["script-src", "connect-src", "img-src"]) {
      const directive = directives.find(([first]) => first === name);
      expect(directive).toContain("https://specify.acme.com");
    }
  });
});
