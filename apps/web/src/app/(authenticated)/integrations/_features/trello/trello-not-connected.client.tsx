"use client";

import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { TrelloConnectOptions } from "./trello-connect-options.client";
import { TrelloReturnNotice } from "./trello-return-notice.client";

type TrelloNotConnectedProps = {
  consentCancelled: boolean;
};

export function TrelloNotConnected({
  consentCancelled,
}: TrelloNotConnectedProps) {
  return (
    <div className="flex flex-col gap-4">
      {consentCancelled ? (
        <Alert>
          <AlertDescription>
            Authorization was cancelled. Nothing was connected.
          </AlertDescription>
        </Alert>
      ) : null}
      <TrelloReturnNotice />
      <p className="max-w-2xl text-sm text-muted-foreground">
        No Trello account connected. Once it is, each comment can become a card
        on a Trello board, and a status changed on either side changes on the
        other.
      </p>
      <TrelloConnectOptions />
    </div>
  );
}
