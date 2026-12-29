import Link from "next/link";
import { GUIDE_LINK } from "./guide-text";

/** Anthropic's rules on running Claude Code and the Agent SDK on a subscription. */
const SUBSCRIPTION_TERMS_URL =
  "https://code.claude.com/docs/en/legal-and-compliance";

type AccessLinkProps = {
  children: React.ReactNode;
};

/** Names what the voice assistant runs on, linked to where it is connected. */
export function IntegrationsLink({ children }: AccessLinkProps) {
  return (
    <Link href="/integrations#ai" className={GUIDE_LINK}>
      {children}
    </Link>
  );
}

/** Names the Claude subscription, linked to the terms it runs under. */
export function ClaudeSubscriptionLink({ children }: AccessLinkProps) {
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
