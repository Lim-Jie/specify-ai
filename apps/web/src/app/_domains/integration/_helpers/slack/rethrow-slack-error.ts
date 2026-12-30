import { RetryAfterError } from "inngest";

import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { SlackRequestError } from "../../_services/slack/slack-request-error";
import { describeSlackError } from "./describe-slack-error";

/** For a person waiting for the answer: says why Slack refused. */
export function rethrowSlackErrorAsDomainError(error: unknown): never {
  if (error instanceof SlackRequestError) {
    throw new PreconditionFailedError(
      describeSlackError(error.code, error.retryAfterSeconds),
      { cause: error },
    );
  }
  throw error;
}

/** For a job: tries again no sooner than Slack asks. */
export function rethrowSlackRateLimitAsRetryAfter(error: unknown): never {
  if (error instanceof SlackRequestError && error.retryAfterSeconds) {
    throw new RetryAfterError(error.message, error.retryAfterSeconds * 1000, {
      cause: error,
    });
  }
  throw error;
}
