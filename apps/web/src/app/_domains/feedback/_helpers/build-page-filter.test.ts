import { describe, expect, it } from "vitest";
import { buildPageFilter } from "./build-page-filter";

const HIDDEN = "https://client.test/invite?step=1&token=%5Bredacted%5D";

function isOnPage(url: string, pageUrl: string | null) {
  return buildPageFilter(url).isOnPage({ pageUrl });
}

describe("buildPageFilter", () => {
  it("asks for the exact address of a page without a secret", () => {
    const url = "https://client.test/search?q=a%20b&page=2#results";
    expect(buildPageFilter(url).where).toEqual({ pageUrl: url });
  });

  it("asks for both addresses of a page whose link asks for a PIN", () => {
    const url = "https://client.test/search?page=2&specify=";
    expect(buildPageFilter(url).where).toEqual({
      pageUrl: { in: [url, "https://client.test/search?page=2"] },
    });
  });

  it("matches a page whose secret stands in an address it holds", () => {
    const whole = `https://client.test/login?next=${encodeURIComponent("/invite?token=abc")}`;
    const hidden = `https://client.test/login?next=${encodeURIComponent("/invite?token=%5Bredacted%5D")}`;
    for (const url of [whole, hidden]) {
      expect(isOnPage(url, whole)).toBe(true);
      expect(isOnPage(url, hidden)).toBe(true);
      expect(isOnPage(url, "https://client.test/login")).toBe(false);
    }
  });

  it.each([
    ["whole", "https://client.test/invite?step=1&token=invite-secret-1"],
    ["hidden", HIDDEN],
    ["hidden and decoded", decodeURIComponent(HIDDEN)],
  ])("matches a page whose secret was sent %s", (_, url) => {
    expect(buildPageFilter(url).where).toEqual({
      pageUrl: { startsWith: "https://client.test/invite" },
    });
    expect(isOnPage(url, HIDDEN)).toBe(true);
    expect(
      isOnPage(url, "https://client.test/invite?step=1&token=invite-secret-1"),
    ).toBe(true);
  });

  it.each([
    ["another harmless value", HIDDEN.replace("step=1", "step=2")],
    ["no secret", "https://client.test/invite?step=1"],
    ["a longer path", HIDDEN.replace("/invite", "/invite/sent")],
    ["no page", null],
  ])("leaves out a Feedback with %s", (_, pageUrl) => {
    expect(isOnPage(HIDDEN, pageUrl)).toBe(false);
  });

  it.each([
    "https://client.test/invite/4f1a9c0be27d4f1a/accept?step=1",
    "https://client.test/invite/%5Bredacted%5D/accept?step=1",
    "https://client.test/invite/[redacted]/accept?step=1",
  ])("matches the page %s, whose path has the secret", (url) => {
    expect(buildPageFilter(url).where).toEqual({
      pageUrl: { startsWith: "https://client.test/invite/" },
    });
    for (const secret of ["4f1a9c0be27d4f1a", "%5Bredacted%5D"]) {
      const page = `https://client.test/invite/${secret}`;
      expect(isOnPage(url, `${page}/accept?step=1`)).toBe(true);
      expect(isOnPage(url, `${page}/accept?step=2`)).toBe(false);
      expect(isOnPage(url, page)).toBe(false);
    }
  });

  it("matches a page whose secret is in the fragment", () => {
    const url = "https://client.test/app#/reset?token=reset-secret-1";
    expect(buildPageFilter(url).where).toEqual({
      pageUrl: { startsWith: "https://client.test/app" },
    });
    expect(
      isOnPage(url, "https://client.test/app#/reset?token=%5Bredacted%5D"),
    ).toBe(true);
    expect(isOnPage(url, "https://client.test/app#/home")).toBe(false);
  });
});
