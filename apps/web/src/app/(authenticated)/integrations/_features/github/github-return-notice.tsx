import type { GitHubReturn } from "@/app/_domains/integration/_types/github-return";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";

type GitHubReturnNoticeProps = {
  /** The page's `github` parameter, which anyone can write. */
  outcome: string | undefined;
};

/** Says how the last round trip to GitHub ended, when it connected nothing. */
export function GitHubReturnNotice({ outcome }: GitHubReturnNoticeProps) {
  if (outcome === undefined || !Object.hasOwn(NOTICES, outcome)) return null;
  const notice = NOTICES[outcome as GitHubReturn];
  if (!notice) return null;

  return (
    <Alert>
      <AlertDescription>{notice}</AlertDescription>
    </Alert>
  );
}

const NOTICES: Record<GitHubReturn, string | null> = {
  connected: null,
  choose: null,
  unverified:
    "GitHub did not confirm that your account can access this installation. Nothing was connected.",
  "partial-access":
    "You can open only some of the repositories shared by that GitHub account. Ask one of its owners to connect it.",
  taken:
    "That GitHub account is already connected to another organization. Nothing was connected.",
  "other-account":
    "This organization is already connected to another GitHub account. Disconnect it first.",
  expired:
    "This connection request has expired or was already used. Nothing was connected. Connect again.",
  declined: "Authorization was cancelled. Nothing was connected.",
  failed:
    "GitHub did not answer as expected. Nothing was connected. Try again.",
  requested:
    "An owner of that GitHub organization has to approve the installation. Once they have, connect again.",
  forbidden: "Only owners and admins of this organization can connect GitHub.",
  "no-organization": "Choose an organization, then connect GitHub.",
  "app-unavailable":
    "GitHub did not recognize the GitHub App of this server. Nothing was connected.",
  "app-created": "The GitHub App is ready. Nothing is connected yet.",
  "app-failed":
    "The GitHub App was not saved. Delete it on GitHub if it is there, then create it again.",
};
