"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { GetTrelloSetUpOutput } from "../../_services/get-trello-set-up";
import { TrelloKeyForm } from "./trello-key-form.client";

/** The ways to connect Trello that work on this server, for this person. */
export function TrelloConnectOptions() {
  const trpc = useTRPC();
  const setUpQuery = useQuery(
    trpc.authenticated.integrations.trello.getSetUp.queryOptions(),
  );

  return matchQueryStatus(setUpQuery, {
    Loading: <Skeleton className="h-48 w-full" />,
    Errored: <SetUpUnavailable />,
    Empty: <SetUpUnavailable />,
    Success: ({ data: setUp }) => <SetUpOptions setUp={setUp} />,
  });
}

function SetUpUnavailable() {
  return (
    <Alert variant="destructive">
      <AlertDescription>
        Failed to load the ways to connect Trello. Try refreshing the page.
      </AlertDescription>
    </Alert>
  );
}

type SetUpOptionsProps = {
  setUp: GetTrelloSetUpOutput;
};

function SetUpOptions({
  setUp: { canConnect, canStore, hasOAuth },
}: SetUpOptionsProps) {
  if (!canConnect) {
    return (
      <p className="text-sm text-muted-foreground">
        Only owners and admins of this organization can connect Trello.
      </p>
    );
  }

  if (!canStore) {
    return (
      <Alert>
        <AlertTitle>This server cannot store a connection yet</AlertTitle>
        <AlertDescription>
          Set VOICE_TOKEN_ENCRYPTION_KEY in the environment of this server, then
          restart it. It encrypts what Specify keeps to reach Trello.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Cards appear in the name of the Trello member who allows access, and
        Specify can reach every board that member can open. To limit both, use a
        Trello account made for Specify.
      </p>
      {hasOAuth ? (
        <>
          <Button className="self-start" asChild>
            <a href="/api/trello/install">
              <TrelloIcon aria-hidden />
              Connect to Trello
            </a>
          </Button>
          <p className="text-base font-medium">Or connect with an API key</p>
        </>
      ) : null}
      <TrelloKeyForm submitVariant={hasOAuth ? "outline" : "default"} />
    </div>
  );
}
