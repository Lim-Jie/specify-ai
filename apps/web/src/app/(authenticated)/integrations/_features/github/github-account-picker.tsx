import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { Button } from "@workspace/ui/components/button";
import type { GetGitHubAppStatusOutput } from "../../_services/get-github-app-status";

type GitHubAccountPickerProps = {
  choices: GetGitHubAppStatusOutput["choices"];
};

/** The accounts that already have the App, found by the authorization. */
export function GitHubAccountPicker({ choices }: GitHubAccountPickerProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Choose the GitHub account to connect to this organization.
      </p>
      <ul className="divide-y border-y">
        {choices.map(({ key, login, type, avatarUrl }) => (
          <li key={key} className="flex items-center gap-3 py-3">
            <Avatar>
              <AvatarImage src={avatarUrl ?? undefined} alt="" />
              <AvatarFallback>{login.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-base font-medium">{login}</span>
              <span className="text-sm text-muted-foreground">{type}</span>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a
                href={`/api/github/install?choice=${key}`}
                aria-label={`Connect ${login}`}
              >
                Connect
              </a>
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="outline" size="sm" className="self-start" asChild>
        <a href="/api/github/install?account=other">Use another account</a>
      </Button>
    </div>
  );
}
