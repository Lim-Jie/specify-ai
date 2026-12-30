import { describe, expect, it } from "vitest";
import { SubmitJiraApiTokenSchema } from "./submit-jira-api-token.schema";

const VALID = {
  siteAddress: "https://acme.atlassian.net/jira/projects",
  email: " bot@acme.com ",
  apiToken: "ATATT-first\n half",
};

describe("SubmitJiraApiTokenSchema", () => {
  it("keeps the host of the site and the token without line breaks", () => {
    const parsed = SubmitJiraApiTokenSchema.parse(VALID);

    expect(parsed).toEqual({
      siteAddress: "acme.atlassian.net",
      email: "bot@acme.com",
      apiToken: "ATATT-firsthalf",
    });
    // The form parses it, then the server parses the result.
    expect(SubmitJiraApiTokenSchema.parse(parsed)).toEqual(parsed);
  });

  it.each([
    "acme.atlassian.net",
    "https://acme.atlassian.net",
    "https://ACME.atlassian.net/",
    "https://acme.atlassian.net/jira/software/projects/PAY/boards/1?a=b#c",
    "acme.atlassian.net/browse/PAY-1",
  ])("reads the site of %j", (siteAddress) => {
    expect(
      SubmitJiraApiTokenSchema.parse({ ...VALID, siteAddress }).siteAddress,
    ).toBe("acme.atlassian.net");
  });

  it.each([
    "",
    "acme",
    "atlassian.net",
    ".atlassian.net",
    "-acme.atlassian.net",
    "a.b.atlassian.net",
    "acme.atlassian.net.",
    "http://acme.atlassian.net",
    "ftp://acme.atlassian.net",
    "https://acme.atlassian.net:8443",
    "https://user@acme.atlassian.net",
    "https://user:secret@acme.atlassian.net",
    "https://acme.atlassian.net@evil.example",
    "https://evil.example/acme.atlassian.net",
    "https://evil.example#.atlassian.net",
    "https://acme.atlassian.net.evil.example",
    "https://acmeatlassian.net",
    "https://acme.atlassian.com",
    // The first letter is Cyrillic.
    "https://acme.\u0430tlassian.net",
    "https://jira.acme.com",
    "localhost",
    "127.0.0.1",
    "https://169.254.169.254/latest",
    "[::1]",
    "https://10.0.0.8/acme.atlassian.net",
  ])("refuses the address %j", (siteAddress) => {
    expect(
      SubmitJiraApiTokenSchema.safeParse({ ...VALID, siteAddress }).success,
    ).toBe(false);
  });

  it.each([
    { email: "bot" },
    { email: "bot@acme.com:other" },
    { apiToken: " \n " },
    { apiToken: "a".repeat(1001) },
  ])("refuses %j", (change) => {
    expect(
      SubmitJiraApiTokenSchema.safeParse({ ...VALID, ...change }).success,
    ).toBe(false);
  });
});
