import { describe, expect, it } from "vitest";
import {
  GitHubItemUrlSchema,
  parseGitHubItemUrl,
  readGitHubItems,
} from "./github-item";

describe("parseGitHubItemUrl", () => {
  it("reads an issue and a pull request", () => {
    expect(parseGitHubItemUrl("https://github.com/acme/web/issues/12")).toEqual(
      {
        url: "https://github.com/acme/web/issues/12",
        label: "acme/web#12",
        kind: "issue",
        key: "acme/web#12",
      },
    );
    expect(
      parseGitHubItemUrl("https://github.com/Acme-Co/my.web_site/pull/7"),
    ).toEqual({
      url: "https://github.com/Acme-Co/my.web_site/pull/7",
      label: "Acme-Co/my.web_site#7",
      kind: "pull request",
      key: "acme-co/my.web_site#7",
    });
  });

  it.each([
    "https://github.com/acme/web/pull/12/",
    "https://github.com/acme/web/pull/12#issuecomment-1",
    "https://github.com/acme/web/pull/12?notification_referrer_id=x&next=https://evil.test",
  ])("rebuilds %s without what follows the number", (address) => {
    expect(parseGitHubItemUrl(address)?.url).toBe(
      "https://github.com/acme/web/pull/12",
    );
  });

  it.each([
    "",
    "github.com/acme/web/pull/12",
    "http://github.com/acme/web/pull/12",
    "javascript:alert(1)//https://github.com/acme/web/pull/12",
    "https://github.com.evil.test/acme/web/pull/12",
    "https://evil.test/github.com/acme/web/pull/12",
    "https://user@github.com/acme/web/pull/12",
    "https://github.com@evil.test/acme/web/pull/12",
    "https://github.com:8443/acme/web/pull/12",
    "https://gist.github.com/acme/web/pull/12",
    "https://github.com/acme/web",
    "https://github.com/acme/web/pulls",
    "https://github.com/acme/web/issues/new",
    "https://github.com/acme/web/commit/12",
    "https://github.com/acme/web/discussions/12",
    "https://github.com/acme/web/pull/0",
    "https://github.com/acme/web/pull/12abc",
    "https://github.com/acme/web/pull/12/files",
    "https://github.com/acme/web/pull/12/../../../../evil",
    "https://github.com/acme/../issues/12",
    "https://github.com/acme/./issues/12",
    "https://github.com/acme/web%2F..%2Fevil/issues/12",
    "https://github.com//web/issues/12",
    "https://github.com/acme/web/issues/12\nhttps://evil.test",
    'https://github.com/acme/web/issues/12" onclick="alert(1)',
    "https://github.com\\acme\\web\\issues\\12",
  ])("refuses %j", (address) => {
    expect(parseGitHubItemUrl(address)).toBeNull();
  });
});

describe("GitHubItemUrlSchema", () => {
  it("ignores the spaces around a pasted address", () => {
    expect(
      GitHubItemUrlSchema.parse("  https://github.com/acme/web/pull/12\n"),
    ).toBe("https://github.com/acme/web/pull/12");
  });

  it.each([undefined, 12, "https://evil.test"])(
    "says what to enter instead of %j",
    (value) => {
      const { error } = GitHubItemUrlSchema.safeParse(value);
      expect(error?.issues[0]?.message).toBe(
        "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12.",
      );
    },
  );
});

describe("readGitHubItems", () => {
  const issueLink = { issueUrl: "https://github.com/acme/web/issues/3" };

  function link(id: string, url: string, provider = "github") {
    return { id, provider, url };
  }

  it("lists the mirrored Issue first, then every attached item", () => {
    const items = readGitHubItems({
      issueLink,
      links: [
        link("link_1", "https://github.com/acme/web/pull/12"),
        link("link_2", "https://github.com/acme/api/pull/4"),
      ],
    });

    expect(items.map(({ linkId, label }) => [linkId, label])).toEqual([
      [null, "acme/web#3"],
      ["link_1", "acme/web#12"],
      ["link_2", "acme/api#4"],
    ]);
  });

  it("lists the mirrored Issue once when it was attached as well", () => {
    const items = readGitHubItems({
      issueLink,
      links: [link("link_1", "https://github.com/Acme/Web/issues/3")],
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.linkId).toBeNull();
  });

  it("leaves out another provider's link and an address that is not a GitHub item", () => {
    expect(
      readGitHubItems({
        issueLink: { issueUrl: "javascript:alert(1)" },
        links: [
          link("link_1", "https://acme.atlassian.net/browse/PAY-1", "jira"),
          link("link_2", "https://evil.test/acme/web/pull/12"),
        ],
      }),
    ).toEqual([]);
  });
});
