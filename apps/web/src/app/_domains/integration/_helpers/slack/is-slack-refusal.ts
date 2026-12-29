import { SlackRequestError } from "../../_services/slack/slack-request-error";

/** Whether Slack refused a request with one of these error codes. */
export function isSlackRefusal(error: unknown, codes: string[]): boolean {
  return (
    error instanceof SlackRequestError &&
    error.code !== null &&
    codes.includes(error.code)
  );
}
