import type { ChatGptOutcome } from "../_services/chatgpt/complete-chatgpt-sign-in";

/** What the page is told of a sign-in with ChatGPT, once the browser is back. */
export const CHATGPT_RETURN_PARAM = "chatgpt";

/** Null for what the connection itself shows. */
const NOTICES: Record<ChatGptOutcome, string | null> = {
  welcome: null,
  connected: null,
  no_plan: null,
  declined: "You did not allow the sign-in. Nothing was changed.",
  other_account:
    "You signed in with another ChatGPT account than before. Nothing was changed. To switch, choose Use another account.",
  expired:
    "This sign-in took too long or was already used. Nothing was changed. Try again.",
  forbidden: "Only owners and admins of this organization can connect ChatGPT.",
  failed: "OpenAI did not confirm the sign-in. Nothing was changed. Try again.",
};

/** Of the address, which anyone can write, so an unknown word says nothing. */
export function describeChatGptReturn(outcome: string | null): string | null {
  if (outcome === null || !Object.hasOwn(NOTICES, outcome)) return null;
  return NOTICES[outcome as ChatGptOutcome];
}

export function isChatGptWelcome(outcome: string | null) {
  return outcome === ("welcome" satisfies ChatGptOutcome);
}
