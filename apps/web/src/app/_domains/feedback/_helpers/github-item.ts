import { z } from "zod";

// Owner, repository, kind and number, and nothing before or after them but
// what a browser adds when it copies the address: a slash, a query, a fragment.
// A repository named `.` or `..` would make the address another page.
const GITHUB_ITEM_URL =
  /^https:\/\/github\.com\/([\w-]{1,39})\/(?!\.{1,2}\/)([\w.-]{1,100})\/(issues|pull)\/([1-9]\d{0,9})\/?(?:[?#]\S*)?$/;

export const GITHUB_ITEM_URL_NOTICE =
  "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12.";

/**
 * The GitHub issue or pull request an address names, or null when it names
 * anything else. `url` is rebuilt from the parts: it is the only address to
 * store or to open.
 */
export function parseGitHubItemUrl(address: string) {
  const [, owner, repo, path, number] = GITHUB_ITEM_URL.exec(address) ?? [];
  if (!owner || !repo || !path || !number) return null;

  const label = `${owner}/${repo}#${number}`;
  return {
    url: `https://github.com/${owner}/${repo}/${path}/${number}`,
    label,
    kind: path === "pull" ? "pull request" : "issue",
    // GitHub ignores the case of a name, and numbers issues and pull requests
    // in one series, so this is one item however its address is written.
    key: label.toLowerCase(),
  };
}

export const GitHubItemUrlSchema = z
  .string({ error: GITHUB_ITEM_URL_NOTICE })
  .trim()
  .refine((address) => parseGitHubItemUrl(address) !== null, {
    error: GITHUB_ITEM_URL_NOTICE,
  });

type FeedbackGitHubLinks = {
  /** The Issue the GitHub Tracker mirrors the Feedback into. */
  issueLink: { issueUrl: string } | null;
  links: Array<{ id: string; provider: string; url: string }>;
};

/**
 * The GitHub issues and pull requests of a Feedback, each once: its mirrored
 * Issue first, then the attached ones. `linkId` is null for the mirrored
 * Issue, which only the Tracker removes.
 */
export function readGitHubItems({ issueLink, links }: FeedbackGitHubLinks) {
  const mirrored = issueLink ? [{ id: null, url: issueLink.issueUrl }] : [];
  const attached = links.filter((link) => link.provider === "github");

  const seen = new Set<string>();
  return [...mirrored, ...attached].flatMap(({ id, url }) => {
    const item = parseGitHubItemUrl(url);
    if (!item || seen.has(item.key)) return [];
    seen.add(item.key);
    return [{ ...item, linkId: id }];
  });
}
