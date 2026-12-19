import type { SDKAssistantMessageError } from "@anthropic-ai/claude-agent-sdk";

/** Why a turn gave no answer. `unsafe` is our own refusal to run. */
export type TurnFailure = SDKAssistantMessageError | "unsafe";

const SIGN_IN_PROBLEM =
  "I can't sign in to Claude. Please ask the site's owner to check the Claude token in the dashboard.";
const PLAN_PROBLEM =
  "The Claude subscription has reached its usage limit, so I can't answer right now. Please try again later.";
const BUSY_PROBLEM =
  "Claude isn't responding right now. Please try again in a moment.";
const OTHER_PROBLEM = "Something went wrong on my side. Please say that again.";

const SPOKEN: Partial<Record<TurnFailure, string>> = {
  authentication_failed: SIGN_IN_PROBLEM,
  oauth_org_not_allowed: SIGN_IN_PROBLEM,
  account_on_hold: SIGN_IN_PROBLEM,
  verification_required: SIGN_IN_PROBLEM,
  billing_error: PLAN_PROBLEM,
  rate_limit: PLAN_PROBLEM,
  overloaded: BUSY_PROBLEM,
  server_error: BUSY_PROBLEM,
  model_not_found:
    "The Claude model chosen for this project isn't available. Please ask the site's owner to check it in the dashboard.",
  unsafe:
    "I can't run safely right now. Please tell the site's owner to check the voice agent.",
};

export function spokenFailure(failure: TurnFailure) {
  return SPOKEN[failure] ?? OTHER_PROBLEM;
}
