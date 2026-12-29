/**
 * Why a round trip to Linear connected nothing, as the `error` parameter of the
 * integrations page carries it. What Linear itself answers follows
 * `linear_oauth_`, in its own words.
 */
export type LinearConnectError =
  | "linear_no_active_org"
  | "linear_not_authenticated"
  | "linear_insufficient_role"
  | "linear_not_configured"
  | "linear_missing_code_or_state"
  | "linear_state_mismatch"
  | "linear_token_exchange_failed"
  | "linear_org_fetch_failed"
  | "linear_workspace_taken"
  | `linear_oauth_${string}`;
