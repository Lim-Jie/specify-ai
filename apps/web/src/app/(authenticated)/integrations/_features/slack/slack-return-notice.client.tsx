"use client";

import type { SlackReturnError } from "@/app/_domains/integration/_types/slack-return-error";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { useSearchParams } from "next/navigation";

/** Says why the last round trip to Slack connected nothing. */
export function SlackReturnNotice() {
  // Anyone can write this address, so only a known code says something.
  const error = useSearchParams().get("error") ?? "";
  if (!Object.hasOwn(NOTICES, error)) return null;

  return (
    <Alert variant="destructive">
      <AlertDescription>{NOTICES[error as SlackReturnError]}</AlertDescription>
    </Alert>
  );
}

const NOTICES: Record<SlackReturnError, string> = {
  slack_cancelled:
    "The authorization in Slack was cancelled. Nothing was connected.",
  slack_expired:
    "This connection request has expired or was already used. Nothing was connected. Connect again.",
  slack_failed: "Slack did not complete the connection. Try again.",
  slack_forbidden:
    "Only owners and admins of this organization can connect Slack.",
  slack_no_organization: "Choose an organization, then connect Slack.",
  slack_not_configured:
    "Connecting through Slack's own page is not set up on this server.",
  slack_upgrade_required: "Slack is available on paid plans.",
  slack_workspace_taken:
    "This Slack workspace is already connected to another organization. Disconnect it there first, or choose another workspace.",
};
