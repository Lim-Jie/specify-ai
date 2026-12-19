import {
  SessionRefusalSchema,
  StartedSessionSchema,
} from "@workspace/voice-protocol";
import type { StartSession } from "@workspace/voice-protocol";

/** Says in one line why a conversation cannot start. */
export class SessionRefused extends Error {
  constructor(
    message: string,
    /** Whether pressing again may help. */
    readonly canRetry: boolean,
  ) {
    super(message);
    this.name = "SessionRefused";
  }
}

const REFUSALS = {
  VOICE_DISABLED: "The assistant is turned off for this project.",
  VOICE_NOT_CONFIGURED: "The assistant is not set up yet.",
  DAILY_LIMIT_REACHED: "Today's limit is reached. Try again tomorrow.",
  SUBSCRIPTION_LIMIT_REACHED:
    "The assistant has reached its usage limit. Try again later.",
} as const;

const FAILED = "The assistant could not start.";

type ApiInput = {
  apiOrigin: string;
  projectId: string;
  reviewerToken: string;
};

export function createSessionApi({
  apiOrigin,
  projectId,
  reviewerToken,
}: ApiInput) {
  const url = `${apiOrigin}/api/v1/voice/sessions`;
  const headers = {
    "X-API-Key": projectId,
    "X-Reviewer-Token": reviewerToken,
  };

  return {
    async start(input: StartSession) {
      const response = await fetch(url, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }).catch(() => null);
      if (!response) throw new SessionRefused(FAILED, true);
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

    /** Best effort: the agent ends the conversation too when it can. */
    async end(conversationId: string) {
      await fetch(`${url}/${conversationId}/end`, {
        method: "POST",
        headers,
        // The User often leaves the page right after.
        keepalive: true,
      }).catch(() => null);
    },
  };
}
