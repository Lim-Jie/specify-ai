type SlackRequestErrorDetails = {
  /** Slack's own error code, or null when Slack gave no usable answer. */
  code: string | null;
  /** How long Slack asks to wait, when it limited the request. */
  retryAfterSeconds?: number;
  cause?: unknown;
};

/**
 * Slack refused a request or gave an answer we cannot use. Infrastructure, like
 * `LinearRequestError` and `JiraRequestError`: a plain `Error` subclass, never a
 * `DomainError`, so a durable function keeps retrying it and a transport keeps
 * masking it (ADR 0012). A caller tells a lasting refusal from an outage by its
 * code, never by its message.
 */
export class SlackRequestError extends Error {
  readonly code: string | null;
  readonly retryAfterSeconds: number | undefined;

  constructor(
    message: string,
    { code, retryAfterSeconds, cause }: SlackRequestErrorDetails,
  ) {
    super(message, { cause });
    this.name = "SlackRequestError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
