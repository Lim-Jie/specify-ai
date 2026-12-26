import Anthropic from "@anthropic-ai/sdk";
import { type OfferedModel, offerModels } from "@workspace/voice-protocol";
import { anthropicKeyCipher } from "./anthropic-key-crypto";

const KEPT_MS = 60 * 60_000;
/** Soon enough to recover, and never one request per press of a Reviewer. */
const RETRY_AFTER_MS = 60_000;
/** The voice agent waits five seconds for its start, which this is a part of. */
const TIMEOUT_MS = 3_000;

type Listed = {
  ciphertext: string;
  models: Promise<OfferedModel[] | null>;
  until: number;
};

// By Organization, and good for one key only: another key may reach others.
const listed = new Map<string, Listed>();

/**
 * The models an Organization's own API key can use, as Claude listed them last,
 * or null when it never did.
 */
export function listApiKeyModels({
  organizationId,
  ciphertext,
}: {
  organizationId: string;
  ciphertext: string;
}): Promise<OfferedModel[] | null> {
  const kept = listed.get(organizationId);
  const known = kept?.ciphertext === ciphertext ? kept : undefined;
  if (known && Date.now() < known.until) return known.models;

  const models = askClaude(ciphertext).then((answer) => {
    if (answer) entry.until = Date.now() + KEPT_MS;
    return answer ?? known?.models ?? null;
  });
  const entry: Listed = {
    ciphertext,
    models,
    until: Date.now() + RETRY_AFTER_MS,
  };
  listed.set(organizationId, entry);
  return models;
}

export type ListApiKeyModelsOutput = Awaited<
  ReturnType<typeof listApiKeyModels>
>;

async function askClaude(ciphertext: string) {
  try {
    const claude = new Anthropic({
      apiKey: anthropicKeyCipher.decrypt(ciphertext),
      timeout: TIMEOUT_MS,
      maxRetries: 0,
    });
    // The most one page holds, which is far more than there are.
    const { data } = await claude.models.list({ limit: 1000 });
    return offerModels(data);
  } catch (error) {
    // The status only: the rest of the error can tell whose key it is.
    const status: unknown =
      error instanceof Anthropic.APIError ? error.status : undefined;
    console.warn(
      `[voice] Claude did not list its models: ${typeof status === "number" ? status : "no answer"}`,
    );
    return null;
  }
}
