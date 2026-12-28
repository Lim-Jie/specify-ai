import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { Button } from "@workspace/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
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
      <ItemGroup className="gap-2">
        {choices.map(({ key, login, type, avatarUrl }) => (
          <Item key={key} variant="outline" size="sm" role="listitem">
            <ItemMedia>
              <Avatar>
                <AvatarImage src={avatarUrl ?? undefined} alt="" />
                <AvatarFallback>
                  {login.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{login}</ItemTitle>
              <ItemDescription>{type}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button size="sm" asChild>
                <a
                  href={`/api/github/install?choice=${key}`}
                  aria-label={`Connect ${login}`}
                >
                  Connect
                </a>
              </Button>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      <Button variant="outline" size="sm" className="self-start" asChild>
        <a href="/api/github/install?account=other">Use another account</a>
      </Button>
    </div>
  );
}
