import { GUIDE_LINK } from "./guide-text";

/** Where Anthropic makes the API keys that Cloud and Self-hosted run on. */
const API_KEYS_URL = "https://platform.claude.com/settings/keys";
/** Anthropic's rules on running Claude Code and the Agent SDK on a subscription. */
const SUBSCRIPTION_TERMS_URL =
  "https://code.claude.com/docs/en/legal-and-compliance";

type ClaudeAccessLinkProps = {
  children: React.ReactNode;
};

/** Names an Anthropic API key as what the voice assistant runs on. */
export function ApiKeyLink({ children }: ClaudeAccessLinkProps) {
  return (
    <a
      href={API_KEYS_URL}
      target="_blank"
      rel="noreferrer"
      className={GUIDE_LINK}
    >
      {children}
    </a>
  );
}

/** Names the Claude subscription, linked to the terms it runs under. */
export function ClaudeSubscriptionLink({ children }: ClaudeAccessLinkProps) {
  return (
    <a
      href={SUBSCRIPTION_TERMS_URL}
      target="_blank"
      rel="noreferrer"
      className={GUIDE_LINK}
    >
      {children}
    </a>
  );
}
