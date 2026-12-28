import {
  PastConversationsSchema,
  PastMessagesSchema,
  SessionRefusalSchema,
  StartedSessionSchema,
} from "@workspace/voice-protocol";
import type { StartSession } from "@workspace/voice-protocol";
import { fetchApi } from "@workspace/widget-core";

import { endConversation } from "../end-conversation.js";
import type { Caller } from "../end-conversation.js";

/** Says in one line why a conversation cannot start. */
export class SessionRefused extends Error {
  constructor(
    message: string,
    /** Whether pressing again may help. */
    readonly canRetry: boolean,
    /** Whether the server said so, and not a request that went nowhere. */
    readonly isAnswer = true,
  ) {
    super(message);
    this.name = "SessionRefused";
  }
}

const REFUSALS = {
  VOICE_DISABLED: "The assistant is turned off for this project.",
  VOICE_NOT_CONFIGURED: "The assistant is not set up yet.",
  DAILY_LIMIT_REACHED: "Today's limit is reached. Try again tomorrow.",
  MONTHLY_LIMIT_REACHED:
    "This month's limit is reached. Try again when it resets.",
  SUBSCRIPTION_LIMIT_REACHED:
    "The assistant has reached its usage limit. Try again later.",
} as const;

const FAILED = "The assistant could not start.";

export function createSessionApi(caller: Caller) {
  const { apiOrigin, projectId, reviewerToken } = caller;
  const url = `${apiOrigin}/api/v1/voice/sessions`;
  const headers = {
    "X-API-Key": projectId,
    "X-Reviewer-Token": reviewerToken,
  };

  async function read(address: string): Promise<unknown> {
    const response = await fetchApi(address, { headers });
    if (!response.ok) throw new Error(`Answered ${response.status}.`);
    return response.json();
  }

  return {
    /** The conversations the Reviewer can go on with, the latest first. */
    async listPast() {
      return PastConversationsSchema.parse(await read(url)).conversations;
    },

    /** What was said in one of them. */
    async readPast(conversationId: string) {
      const past = await read(`${url}/${conversationId}`);
      return PastMessagesSchema.parse(past).messages;
    },

    async start(input: StartSession) {
      const response = await fetchApi(url, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }).catch(() => null);
      if (!response) throw new SessionRefused(FAILED, true, false);
      const body: unknown = await response.json().catch(() => null);
      if (response.ok) {
        const session = StartedSessionSchema.safeParse(body);
        if (session.success) return session.data;
        throw new SessionRefused(FAILED, true);
      }
      const { data: refusal } = SessionRefusalSchema.safeParse(body);
      if (refusal?.code) {
        throw new SessionRefused(REFUSALS[refusal.code], false);
      }
      throw new SessionRefused(
        response.status === 403
          ? "This review link is no longer valid."
          : FAILED,
        response.status !== 403,
      );
    },

    end: (conversationId: string) => endConversation(caller, conversationId),
  };
}
