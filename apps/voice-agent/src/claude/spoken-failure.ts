import type { SDKAssistantMessageError } from "@anthropic-ai/claude-agent-sdk";

import type { ClaudeLogin } from "./claude-options.js";

/**
 * Why a turn gave no answer. `unsafe` is our own refusal to run, and
 * `not_connected` means Claude has nothing it may sign in with.
 */
export type TurnFailure = SDKAssistantMessageError | "unsafe" | "not_connected";

const OTHER_PROBLEM = "Something went wrong on my side. Please say that again.";
const BUSY_PROBLEM =
  "Claude isn't responding right now. Please try again in a moment.";
const SIGN_IN_FAILURES: readonly TurnFailure[] = [
  "authentication_failed",
  "oauth_org_not_allowed",
  "account_on_hold",
  "verification_required",
];

const SPOKEN: Partial<Record<TurnFailure, string>> = {
  not_connected:
    "Claude isn't connected to this site yet. Please ask the site's owner to connect Claude in the Specify dashboard.",
  overloaded: BUSY_PROBLEM,
  server_error: BUSY_PROBLEM,
  model_not_found:
    "The Claude model chosen for this project isn't available. Please ask the site's owner to check it in the dashboard.",
  // The same request would be refused again, and the log says why.
  invalid_request:
    "Claude refused the request as invalid, so I can't answer. Please tell the site's owner to check the voice agent.",
  unsafe:
    "I can't run safely right now. Please tell the site's owner to check the voice agent.",
};

const KEY_RATE_LIMIT =
  "Claude is getting too many requests right now. Please try again in a moment.";

const onSignInFailure = (spoken: string) =>
  Object.fromEntries(SIGN_IN_FAILURES.map((failure) => [failure, spoken]));

// A key is billed per use; the local sign-in is its owner's own subscription.
// The dashboard shows the Organization's key, and never the server's.
const BY_LOGIN: Record<
  ClaudeLogin["kind"],
  Partial<Record<TurnFailure, string>>
> = {
  "api-key": {
    ...onSignInFailure(
      "I can't sign in to Claude. Please ask the site's owner to check the Claude API key in the Specify dashboard.",
    ),
    billing_error:
      "The Anthropic account behind this site has run out of credit, so I can't answer right now. Please tell the site's owner.",
    rate_limit: KEY_RATE_LIMIT,
  },
  "server-key": {
    ...onSignInFailure(
      "I can't sign in to Claude. Please ask the site's owner to check the Claude API key set on the Specify server.",
    ),
    billing_error:
      "The Anthropic account behind this Specify server has run out of credit, so I can't answer right now. Please tell the site's owner.",
    rate_limit: KEY_RATE_LIMIT,
  },
  local: {
    ...onSignInFailure(
      "I can't sign in to Claude. On the computer running Specify, run claude auth login, then try again.",
    ),
    billing_error:
      "The Claude subscription has reached its usage limit, so I can't answer right now. Please try again later.",
    rate_limit:
      "The Claude subscription has reached its usage limit, so I can't answer right now. Please try again later.",
  },
};

export function spokenFailure(
  failure: TurnFailure,
  login: ClaudeLogin["kind"] | null,
) {
  return (
    (login && BY_LOGIN[login][failure]) ?? SPOKEN[failure] ?? OTHER_PROBLEM
  );
}
