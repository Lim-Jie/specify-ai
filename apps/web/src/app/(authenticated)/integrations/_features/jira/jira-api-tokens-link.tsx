import type { ReactNode } from "react";

type JiraApiTokensLinkProps = { children: ReactNode };

/** To the page of an Atlassian account where its API tokens are kept. */
export function JiraApiTokensLink({ children }: JiraApiTokensLinkProps) {
  return (
    <a
      href="https://id.atlassian.com/manage-profile/security/api-tokens"
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-4 hover:text-foreground"
    >
      {children}
    </a>
  );
}
