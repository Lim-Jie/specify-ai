"use client";

import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { useSearchParams } from "next/navigation";

const EXPIRED =
  "This connection request has expired or was already used. Nothing was connected. Connect again.";

// Keyed on the `error` the Jira routes send back. Anyone can write the address,
// so it only ever picks one of these sentences.
const NOTICES: Record<string, string> = {
  jira_not_configured:
    "Atlassian sign-in is not set up on this server: JIRA_CLIENT_ID or JIRA_CLIENT_SECRET is missing.",
  jira_not_authenticated:
    "Your session has ended. Sign in, then connect again.",
  jira_no_active_org: "Choose an organization, then connect Jira.",
  jira_insufficient_role:
    "Only owners and admins of this organization can connect Jira.",
  jira_missing_code_or_state: EXPIRED,
  jira_state_mismatch: EXPIRED,
  jira_token_storage_not_configured:
    "This server cannot store the connection: its encryption key is missing or not valid. Nothing was connected.",
  jira_token_exchange_failed:
    "Atlassian did not complete the connection. Nothing was connected. Try again.",
  jira_sites_fetch_failed:
    "Atlassian did not return your Jira sites. Nothing was connected. Try again.",
  jira_no_sites:
    "This Atlassian account has no Jira site that Specify can use. Nothing was connected.",
  jira_site_taken:
    "That Jira site is already connected to another organization. Nothing was connected.",
  jira_other_site:
    "Your projects are linked to another Jira site. Give Specify access to that site, or disconnect Jira first. Nothing was changed.",
  jira_oauth_access_denied:
    "Authorization was cancelled. Nothing was connected.",
};

/** Says why the last trip to Atlassian connected nothing. */
export function JiraReturnNotice() {
  const code = useSearchParams().get("error");
  if (!code?.startsWith("jira_")) return null;

  const notice = Object.hasOwn(NOTICES, code)
    ? NOTICES[code]
    : "Atlassian refused the authorization. Nothing was connected. Try again.";
  return (
    <Alert>
      <AlertDescription>{notice}</AlertDescription>
    </Alert>
  );
}
