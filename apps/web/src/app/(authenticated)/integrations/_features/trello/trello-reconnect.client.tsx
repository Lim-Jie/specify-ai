"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { TrelloConnectOptions } from "./trello-connect-options.client";
import { TrelloReturnNotice } from "./trello-return-notice.client";

type TrelloReconnectProps = {
  usesApiKey: boolean;
};

export function TrelloReconnect({ usesApiKey }: TrelloReconnectProps) {
  return (
    <div className="flex flex-col gap-4">
      <Alert variant="destructive">
        <AlertTitle>Reconnection required</AlertTitle>
        <AlertDescription>
          {usesApiKey
            ? "Trello no longer accepts the token. It was revoked, or its API key was deleted."
            : "Trello refused the authorization, likely because the authorizing member revoked it or lost access."}{" "}
          Reconnect to resume syncing. Your linked projects are kept.
        </AlertDescription>
      </Alert>
      <TrelloReturnNotice />
      <TrelloConnectOptions />
    </div>
  );
}
