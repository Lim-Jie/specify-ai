import { describe, expect, it } from "vitest";
import { isJiraSite, parseJiraIssueUrl, readJiraIssues } from "./jira-issue";

describe("parseJiraIssueUrl", () => {
  it("reads the site and the key of an issue", () => {
    expect(
      parseJiraIssueUrl("https://acme.atlassian.net/browse/PAY-12"),
    ).toEqual({
      url: "https://acme.atlassian.net/browse/PAY-12",
      label: "PAY-12",
      site: "acme.atlassian.net",
      key: "acme.atlassian.net/pay-12",
    });
  });

  it.each([
    "https://ACME.atlassian.net/browse/pay-12",
    "https://acme.atlassian.net/browse/PAY-12/",
    "https://acme.atlassian.net/browse/PAY-12?focusedCommentId=1&next=https://evil.test",
    "https://acme.atlassian.net/browse/PAY-12#comment",
  ])("rebuilds %s from its parts", (address) => {
    expect(parseJiraIssueUrl(address)?.url).toBe(
      "https://acme.atlassian.net/browse/PAY-12",
    );
  });

  it.each([
    "",
    "PAY-12",
    "acme.atlassian.net/browse/PAY-12",
    "http://acme.atlassian.net/browse/PAY-12",
    "javascript:alert(1)//https://acme.atlassian.net/browse/PAY-12",
    "data:text/html,https://acme.atlassian.net/browse/PAY-12",
    "https://user@acme.atlassian.net/browse/PAY-12",
    "https://user:secret@acme.atlassian.net/browse/PAY-12",
    "https://acme.atlassian.net@evil.test/browse/PAY-12",
    "https://acme.atlassian.net:8443/browse/PAY-12",
    "https://acme.atlassian.net\\@evil.test/browse/PAY-12",
    "https://acme.atlassian.net%2eevil.test/browse/PAY-12",
    "https://аcme.atlassian.net/browse/PAY-12",
    "https://localhost/browse/PAY-12",
    "https://[::1]/browse/PAY-12",
    "https://acme.atlassian.net/browse/PAY",
    "https://acme.atlassian.net/browse/P-12",
    "https://acme.atlassian.net/browse/12-12",
    "https://acme.atlassian.net/browse/PAY-0",
    "https://acme.atlassian.net/browse/PAY-12abc",
    "https://acme.atlassian.net/browse/PAY-12/../../logout",
    "https://acme.atlassian.net//browse/PAY-12",
    "https://acme.atlassian.net/projects/PAY/issues/PAY-12",
    "https://acme.atlassian.net/jira/browse/PAY-12",
    "https://acme.atlassian.net/browse/PAY-12\nhttps://evil.test",
    'https://acme.atlassian.net/browse/PAY-12" onclick="alert(1)',
  ])("refuses %j", (address) => {
    expect(parseJiraIssueUrl(address)).toBeNull();
  });
});

describe("isJiraSite", () => {
  it("accepts any site that Atlassian hosts, connected or not", () => {
    expect(isJiraSite("acme.atlassian.net", null)).toBe(true);
    expect(isJiraSite("other.atlassian.net", "https://jira.acme.com")).toBe(
      true,
    );
  });

  it("accepts the connected site under a domain of its own", () => {
    expect(isJiraSite("jira.acme.com", "https://jira.acme.com")).toBe(true);
    expect(isJiraSite("jira.acme.com", "https://jira.acme.com/")).toBe(true);
  });

  it.each([
    "jira.acme.com",
    "atlassian.net",
    "atlassian.net.evil.test",
    "acme.atlassian.net.evil.test",
    "evilatlassian.net",
    "a.b.atlassian.net",
  ])("refuses %s when no site is connected", (site) => {
    expect(isJiraSite(site, null)).toBe(false);
  });

  it("accepts nothing near the connected site", () => {
    const connected = "https://jira.acme.com";

    expect(isJiraSite("acme.com", connected)).toBe(false);
    expect(isJiraSite("evil.jira.acme.com", connected)).toBe(false);
    expect(isJiraSite("jira.acme.com", "http://jira.acme.com")).toBe(false);
    expect(isJiraSite("jira.acme.com", "https://jira.acme.com:8443")).toBe(
      false,
    );
    expect(isJiraSite("jira.acme.com", "not an address")).toBe(false);
  });
});

describe("readJiraIssues", () => {
  const jiraIssueLink = {
    issueKey: "PAY-3",
    issueUrl: "https://acme.atlassian.net/browse/PAY-3",
  };

  function link(id: string, url: string, provider = "jira") {
    return { id, provider, url };
  }

  it("lists the mirrored Issue first, then every attached one", () => {
    const issues = readJiraIssues({
      jiraIssueLink,
      links: [
        link("link_1", "https://acme.atlassian.net/browse/PAY-12"),
        link("link_2", "https://jira.acme.com/browse/OPS-4"),
      ],
    });

    expect(issues.map(({ linkId, label }) => [linkId, label])).toEqual([
      [null, "PAY-3"],
      ["link_1", "PAY-12"],
      ["link_2", "OPS-4"],
    ]);
  });

  it("lists the mirrored Issue once when it was attached as well", () => {
    const issues = readJiraIssues({
      jiraIssueLink,
      links: [link("link_1", "https://acme.atlassian.net/browse/PAY-3")],
    });

    expect(issues).toHaveLength(1);
    expect(issues[0]?.linkId).toBeNull();
  });

  it("keeps the same key on two sites apart", () => {
    const issues = readJiraIssues({
      jiraIssueLink,
      links: [link("link_1", "https://other.atlassian.net/browse/PAY-3")],
    });

    expect(issues.map(({ linkId }) => linkId)).toEqual([null, "link_1"]);
  });

  it("leaves out another provider's link and an address that is not an issue", () => {
    expect(
      readJiraIssues({
        jiraIssueLink: null,
        links: [
          link("link_1", "https://github.com/acme/web/pull/12", "github"),
          link("link_2", "javascript:alert(1)"),
          link("link_3", "https://acme.atlassian.net/browse/PAY-1", "github"),
        ],
      }),
    ).toEqual([]);
  });
});
