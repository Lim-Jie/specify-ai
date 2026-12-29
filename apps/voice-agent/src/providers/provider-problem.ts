import { AISDKError, APICallError, StreamProviderError } from "ai";
import { z } from "zod";

import type { TurnFailure } from "../brain.js";
import { SignInError } from "./plan-sign-in.js";

/** What went wrong with a request, whoever the provider is. */
export type ProviderProblem = {
  failure: TurnFailure;
  /** For the log. Never the message of a refused key: it can repeat the key. */
  text: string;
  /** Whether the same request may work in a moment. */
  isPassing: boolean;
  /** How long the provider asks to wait. */
  retryAfterMs: number | null;
  /** Whether it was refused for how hard the model was asked to think. */
  refusesReasoning: boolean;
};

/** The provider took the request, but its answer is not whole. */
export class BrokenAnswerError extends Error {
  override name = "BrokenAnswerError";
  readonly failure: TurnFailure;
  /** Whether asking again may bring a whole one. */
  readonly isPassing: boolean;

  constructor(
    message: string,
    { failure, isPassing }: Pick<ProviderProblem, "failure" | "isPassing">,
  ) {
    super(message);
    this.failure = failure;
    this.isPassing = isPassing;
  }
}

const Text = z
  .union([z.string(), z.number().transform(String)])
  .optional()
  .catch(undefined);
const Details = z.object({
  code: Text,
  type: Text,
  status: Text,
  reason: Text,
  message: Text,
  detail: Text,
  error: Text,
});

/** Each provider has words of its own for these, whatever the status is. */
const BY_WORDS: readonly (readonly [RegExp, TurnFailure])[] = [
  [/subscription_sharing_usage_limit_exceeded/, "billing_error"],
  [
    /subscription_sharing_(user_not_eligible|route_not_supported)/,
    "oauth_org_not_allowed",
  ],
  [
    /insufficient[ _](quota|balance|credit)|exceeded_current_quota|used all available credits|spending limit|usage limit reached|limit exhausted/,
    "billing_error",
  ],
  [/overloaded/, "overloaded"],
  [
    /model_not_(found|exist)|unknown model|model not exist|no endpoints found|model\b.*\b(not found|does not exist|not available|decommissioned)/,
    "model_not_found",
  ],
  [
    /(invalid|incorrect|wrong|not valid|missing).*api[ _-]?key|api[ _-]?key.*(invalid|incorrect|wrong|not valid|missing)/,
    "authentication_failed",
  ],
];

const BY_STATUS: Partial<Record<number, TurnFailure>> = {
  401: "authentication_failed",
  402: "billing_error",
  403: "oauth_org_not_allowed",
  404: "model_not_found",
  408: "server_error",
  409: "overloaded",
  429: "rate_limit",
  503: "overloaded",
  529: "overloaded",
};
const PASSING: readonly TurnFailure[] = [
  "rate_limit",
  "overloaded",
  "server_error",
];
/** Nothing of the message is logged for these. */
const ABOUT_THE_KEY: readonly TurnFailure[] = [
  "authentication_failed",
  "oauth_org_not_allowed",
];
const LONGEST_TEXT = 300;

export function readProblem(error: unknown): ProviderProblem {
  if (error instanceof SignInError) {
    return problem({ failure: error.failure, text: error.message });
  }
  if (error instanceof BrokenAnswerError) {
    const { failure, message: text, isPassing } = error;
    return { ...problem({ failure, text }), isPassing };
  }
  if (
    !APICallError.isInstance(error) &&
    !StreamProviderError.isInstance(error)
  ) {
    return problem({ failure: "unknown", text: describe(error) });
  }

  const { statusCode: status } = error;
  const words = [error.message, ...wordsOf(error)].join(" ");
  const failure = readFailure(status, words.toLowerCase());
  const isKeyProblem = ABOUT_THE_KEY.includes(failure);
  return {
    failure,
    text: [
      status ?? "no answer",
      failure,
      ...(isKeyProblem ? [] : [error.message.slice(0, LONGEST_TEXT)]),
    ].join(" "),
    isPassing: PASSING.includes(failure),
    retryAfterMs: readRetryAfter(error),
    refusesReasoning:
      failure === "invalid_request" && /reason|effort|think/i.test(words),
  };
}

/** A message of the AI SDK can quote what was said, or what a page holds. */
function describe(error: unknown) {
  if (AISDKError.isInstance(error)) return error.name;
  return error instanceof Error ? error.message : "Unknown error.";
}

function problem(known: Pick<ProviderProblem, "failure" | "text">) {
  return {
    ...known,
    isPassing: false,
    retryAfterMs: null,
    refusesReasoning: false,
  };
}

function readFailure(status: number | undefined, words: string): TurnFailure {
  const byWords = BY_WORDS.find(([pattern]) => pattern.test(words));
  if (byWords) return byWords[1];
  // Without a status there was no answer at all.
  if (status === undefined || status >= 500) {
    return BY_STATUS[status ?? 0] ?? "server_error";
  }
  return BY_STATUS[status] ?? "invalid_request";
}

/** The codes beside the message, wherever the provider puts them. */
function wordsOf(error: APICallError | StreamProviderError) {
  const isStreamed = StreamProviderError.isInstance(error);
  const body: unknown = isStreamed ? error.data : parseJson(error.responseBody);
  const known = isStreamed ? [error.code, error.type] : [];
  return [...known, ...detailsOf(body)].filter((word) => word !== undefined);
}

function detailsOf(body: unknown): (string | undefined)[] {
  if (Array.isArray(body)) return body.flatMap(detailsOf);
  if (typeof body !== "object" || body === null) return [];
  const { data } = Details.safeParse(body);
  const inner = [
    "error" in body ? body.error : null,
    "details" in body ? body.details : null,
    "response" in body ? body.response : null,
  ];
  return [...Object.values(data ?? {}), ...inner.flatMap(detailsOf)];
}

function parseJson(text: string | undefined): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

function readRetryAfter(error: APICallError | StreamProviderError) {
  if (!APICallError.isInstance(error)) return null;
  const headers = error.responseHeaders ?? {};
  const ms = Number(headers["retry-after-ms"] ?? NaN);
  if (Number.isFinite(ms)) return ms;
  const seconds = Number(headers["retry-after"] ?? NaN);
  return Number.isFinite(seconds) ? seconds * 1000 : null;
}
