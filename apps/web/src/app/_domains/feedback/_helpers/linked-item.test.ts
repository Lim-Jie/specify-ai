import { describe, expect, it } from "vitest";
import { readLinkedItems, stackLinkedItems } from "./linked-item";

const UNLINKED = {
  issueLink: null,
  jiraIssueLink: null,
  linearIssueLink: null,
  trelloIssueLink: null,
  links: [],
};

const EVERY_SERVICE = {
  issueLink: { issueUrl: "https://github.com/acme/web/issues/3" },
  jiraIssueLink: {
    issueKey: "PAY-3",
    issueUrl: "https://acme.atlassian.net/browse/PAY-3",
  },
  linearIssueLink: {
    issueIdentifier: "ENG-8",
    issueUrl: "https://linear.app/acme/issue/ENG-8/fix-the-menu",
  },
  trelloIssueLink: {
    cardUrl: "https://trello.com/c/aB3dE5fG",
    archived: false,
  },
  links: [],
};

function gitHubLink(number: number) {
  return {
    id: `link_${number}`,
    provider: "github",
    url: `https://github.com/acme/web/pull/${number}`,
  };
}

describe("readLinkedItems", () => {
  it("is empty for a Feedback that is not linked", () => {
    expect(readLinkedItems(UNLINKED)).toEqual([]);
  });

  it("names the item of every service", () => {
    expect(
      readLinkedItems(EVERY_SERVICE).map(({ label, kind }) => [label, kind]),
    ).toEqual([
      ["acme/web#3", "GitHub issue"],
      ["PAY-3", "Jira issue"],
      ["ENG-8", "Linear issue"],
      ["Trello card", null],
    ]);
  });

  it("lists the attached items beside the mirrored ones", () => {
    const items = readLinkedItems({
      ...EVERY_SERVICE,
      links: [
        gitHubLink(12),
        {
          id: "link_jira",
          provider: "jira",
          url: "https://acme.atlassian.net/browse/PAY-9",
        },
      ],
    });

    expect(items.map((item) => item.label)).toEqual([
      "acme/web#3",
      "acme/web#12",
      "PAY-3",
      "PAY-9",
      "ENG-8",
      "Trello card",
    ]);
    expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
  });

  it("says when the Trello card is archived", () => {
    const [item] = readLinkedItems({
      ...UNLINKED,
      trelloIssueLink: {
        cardUrl: "https://trello.com/c/aB3dE5fG",
        archived: true,
      },
    });

    expect(item?.label).toBe("Archived Trello card");
  });

  it.each([
    "javascript:alert(1)",
    " javascript:alert(1)",
    "java\nscript:alert(1)",
    "JavaScript://linear.app/%0aalert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "blob:https://linear.app/1",
    "//linear.app/acme",
    "linear.app/acme",
    "",
  ])("makes no link of the address %j", (address) => {
    expect(
      readLinkedItems({
        issueLink: { issueUrl: address },
        jiraIssueLink: { issueKey: "PAY-3", issueUrl: address },
        linearIssueLink: { issueIdentifier: "ENG-8", issueUrl: address },
        trelloIssueLink: { cardUrl: address, archived: false },
        links: [
          { id: "link_1", provider: "github", url: address },
          { id: "link_2", provider: "jira", url: address },
        ],
      }),
    ).toEqual([]);
  });

  it("keeps an http address, which a tracker of one's own may have", () => {
    const [item] = readLinkedItems({
      ...UNLINKED,
      jiraIssueLink: {
        issueKey: "PAY-3",
        issueUrl: "http://jira.acme.test/browse/PAY-3",
      },
    });

    expect(item?.url).toBe("http://jira.acme.test/browse/PAY-3");
  });
});

describe("stackLinkedItems", () => {
  it("shows up to three services without a count", () => {
    const items = readLinkedItems({ ...EVERY_SERVICE, trelloIssueLink: null });

    expect(stackLinkedItems(items)).toEqual({
      services: ["github", "jira", "linear"],
      circles: ["github", "jira", "linear"],
      restCount: 0,
    });
  });

  it("counts the fourth service and further links to a shown one", () => {
    const items = readLinkedItems({
      ...EVERY_SERVICE,
      links: [gitHubLink(12)],
    });

    expect(stackLinkedItems(items)).toEqual({
      services: ["github", "jira", "linear", "trello"],
      circles: ["github", "jira", "linear"],
      restCount: 2,
    });
  });

  it("gives several links to one service one circle", () => {
    const items = readLinkedItems({
      ...UNLINKED,
      links: [gitHubLink(12), gitHubLink(13), gitHubLink(14)],
    });

    expect(stackLinkedItems(items)).toEqual({
      services: ["github"],
      circles: ["github"],
      restCount: 2,
    });
  });
});
