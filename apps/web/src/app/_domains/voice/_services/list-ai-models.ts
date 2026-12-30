import type { OfferedModel } from "@workspace/voice-protocol";
import type { AiConnectionRef } from "../_helpers/ai-connection-ref";
import { AI_PROVIDER_FACTS } from "../_helpers/ai-providers";
import { fetchProviderModels } from "./ai-provider-client";

const KEPT_MS = 60 * 60_000;
/** Soon enough to recover, and never one request per press of a Reviewer. */
const RETRY_AFTER_MS = 60_000;

type Listed = {
  fingerprint: string;
  models: Promise<OfferedModel[] | null>;
  until: number;
};

// By Organization and connection, and good for one key or sign-in only: another
// one may reach other models.
const listed = new Map<string, Listed>();

/** The key or token itself, asked for only when a list is needed. */
type Secret = { apiKey: string | null; baseUrl: string | null };

/**
 * The models a connection of an Organization can use, as the provider listed
 * them last, or null when it never did.
 */
export function listAiModels({
  organizationId,
  connection: { kind, provider },
  fingerprint,
  readSecret,
}: {
  organizationId: string;
  connection: AiConnectionRef;
  /** What tells one key or sign-in from the next, such as its ciphertext. */
  fingerprint: string;
  readSecret: () => Secret | Promise<Secret>;
}): Promise<OfferedModel[] | null> {
  const place = `${organizationId}:${kind}:${provider}`;
  const kept = listed.get(place);
  const known = kept?.fingerprint === fingerprint ? kept : undefined;
  if (known && Date.now() < known.until) return known.models;

  const models = askProvider(provider, readSecret).then((answer) => {
    if (answer) entry.until = Date.now() + KEPT_MS;
    return answer ?? known?.models ?? null;
  });
  const entry: Listed = {
    fingerprint,
    models,
    until: Date.now() + RETRY_AFTER_MS,
  };
  listed.set(place, entry);
  return models;
}

export type ListAiModelsOutput = Awaited<ReturnType<typeof listAiModels>>;

async function askProvider(
  provider: AiConnectionRef["provider"],
  readSecret: () => Secret | Promise<Secret>,
) {
  let status: number | null = null;
  try {
    const answer = await fetchProviderModels({
      provider,
      ...(await readSecret()),
    });
    if (!answer.failure) return answer.models;
    status = answer.httpStatus;
  } catch {
    // A key this server cannot read, or a sign-in that is no longer accepted.
  }
  // The status only: the rest of an error can tell whose key it is.
  console.warn(
    `[voice] ${AI_PROVIDER_FACTS[provider].company} did not list its models: ${String(status ?? "no answer")}`,
  );
  return null;
}
