import type { LinearConnectError } from "@/app/_domains/integration/_types/linear-connect-error";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";

type LinearConnectNoticeProps = {
  /** The page's `error` parameter, which anyone can write. */
  error: string | null;
};

/** Says why the last round trip to Linear connected nothing. */
export function LinearConnectNotice({ error }: LinearConnectNoticeProps) {
  const reason = error && describeError(error);
  if (!reason) return null;

  return (
    <Alert variant="destructive">
      <AlertTitle>Linear was not connected</AlertTitle>
      <AlertDescription>{reason}</AlertDescription>
    </Alert>
  );
}

// Every code the routes send that Linear did not word itself.
const REASONS: Record<
  Exclude<LinearConnectError, `linear_oauth_${string}`>,
  string
> = {
  linear_no_active_org:
    "No organization is active. Select one, then connect again.",
  linear_not_authenticated:
    "You were signed out before Linear answered. Connect again.",
  linear_insufficient_role:
    "Only owners and admins of this organization can connect Linear.",
  linear_not_configured:
    "This server has no Linear app of its own. Connect with an API key instead.",
  linear_missing_code_or_state:
    "Linear sent back an incomplete answer. Connect again.",
  linear_state_mismatch:
    "The authorization took too long, or was started in another browser. Connect again.",
  linear_token_exchange_failed:
    "Linear did not confirm the authorization. Connect again. If it keeps failing, the settings of this server's Linear app are wrong.",
  linear_org_fetch_failed:
    "Linear authorized Specify, but your workspace could not be read. Connect again.",
  linear_workspace_taken:
    "This Linear workspace is already connected to another Specify organization. Disconnect it there first, or use another workspace.",
};

function describeError(error: string) {
  if (error === "linear_oauth_access_denied") {
    return "The authorization was declined in Linear.";
  }
  if (error.startsWith("linear_oauth_")) {
    return "Linear did not authorize the connection. Connect again.";
  }
  return Object.hasOwn(REASONS, error)
    ? REASONS[error as keyof typeof REASONS]
    : null;
}
