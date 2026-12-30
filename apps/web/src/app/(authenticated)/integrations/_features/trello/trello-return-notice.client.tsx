"use client";

import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { useSearchParams } from "next/navigation";

/**
 * Says why the last trip to the consent screen connected nothing. The `error`
 * parameter is only looked up, never shown: anyone can write it.
 */
export function TrelloReturnNotice() {
  const code = useSearchParams().get("error");
  const notice = code === null ? null : describeError(code);
  if (!notice) return null;

  return (
    <Alert variant="destructive">
      <AlertDescription>{notice}</AlertDescription>
    </Alert>
  );
}

// Every code the routes under /api/trello send.
const NOTICES = new Map([
  [
    "trello_not_configured",
    "Signing in with Atlassian is not set up on this server. Connect with an API key instead.",
  ],
  [
    "trello_storage_not_configured",
    "This server cannot store a Trello connection yet. Set VOICE_TOKEN_ENCRYPTION_KEY in its environment, then restart it.",
  ],
  [
    "trello_not_authenticated",
    "You were signed out before Trello was connected. Connect again.",
  ],
  [
    "trello_no_active_org",
    "No organization is selected. Choose one, then connect Trello.",
  ],
  [
    "trello_insufficient_role",
    "Only owners and admins of this organization can connect Trello.",
  ],
  [
    "trello_missing_code_or_state",
    "The answer from Atlassian was incomplete. Nothing was connected. Connect again.",
  ],
  [
    "trello_state_mismatch",
    "This connection request has expired, or was started in another browser. Nothing was connected. Connect again.",
  ],
  [
    "trello_token_exchange_failed",
    "Atlassian did not accept the connection request. Nothing was connected. If it happens again, check TRELLO_CLIENT_ID and TRELLO_CLIENT_SECRET on this server.",
  ],
  [
    "trello_member_fetch_failed",
    "Trello did not say whose account this is. Nothing was connected. Connect again.",
  ],
]);

function describeError(code: string) {
  if (code.startsWith("trello_oauth_")) {
    return "Atlassian refused the connection. Nothing was connected. Connect again.";
  }
  return NOTICES.get(code) ?? null;
}
