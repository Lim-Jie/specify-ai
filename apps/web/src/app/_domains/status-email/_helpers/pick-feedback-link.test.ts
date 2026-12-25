import { describe, expect, it } from "vitest";
import { pickFeedbackLink } from "./pick-feedback-link";

const siteUrl = "https://acme.com";

describe("pickFeedbackLink", () => {
  it("links the page on the Project's domain or a subdomain of it", () => {
    expect(
      pickFeedbackLink({ pageUrl: "https://www.acme.com/pricing", siteUrl }),
    ).toBe("https://www.acme.com/pricing");
    expect(
      pickFeedbackLink({ pageUrl: "http://staging.acme.com/a?b=1", siteUrl }),
    ).toBe("http://staging.acme.com/a?b=1");
  });

  it("falls back to the site address for a page on another domain", () => {
    for (const pageUrl of [
      "https://evil.com/acme.com",
      "https://acme.com.evil.com/",
      "https://evilacme.com/",
    ]) {
      expect(pickFeedbackLink({ pageUrl, siteUrl })).toBe("https://acme.com/");
    }
  });

  it("falls back to the site address for a page that is not http or https", () => {
    for (const pageUrl of [
      "javascript:alert(1)",
      "data:text/html,hi",
      "ftp://acme.com/file",
      "not a url",
      null,
    ]) {
      expect(pickFeedbackLink({ pageUrl, siteUrl })).toBe("https://acme.com/");
    }
  });

  it("links nothing when the site address is not a web address", () => {
    expect(
      pickFeedbackLink({ pageUrl: "https://acme.com/", siteUrl: "acme" }),
    ).toBeNull();
  });

  it("accepts a local site and its pages", () => {
    expect(
      pickFeedbackLink({
        pageUrl: "http://localhost:3101/checkout",
        siteUrl: "http://localhost:3101",
      }),
    ).toBe("http://localhost:3101/checkout");
  });
});
