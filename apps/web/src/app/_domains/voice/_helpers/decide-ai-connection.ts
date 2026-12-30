import {
  type AiConnectionRef,
  formatConnectionRef,
  readConnectionRef,
} from "./ai-connection-ref";

type StoredConnection = { kind: string; provider: string; createdAt: Date };

type AiConnectionFacts<Stored extends StoredConnection> = {
  /** What an owner or admin put in use, or null while nobody chose. */
  chosen: string | null;
  stored: readonly Stored[];
  isLocalInstance: boolean;
  isClaudeSubscriptionRemoved: boolean;
};

/** With its row, which the Claude sign-in of this computer does not have. */
export type DecidedAiConnection<Stored extends StoredConnection> =
  AiConnectionRef & { stored: Stored | null };

/**
 * What the assistant of an Organization runs on: what was chosen, then what it
 * connected last, then the Claude sign-in of the computer Specify runs on. Null
 * leaves it to the voice server's own key, which the dashboard cannot see.
 *
 * A plan is for its owner's own use, and an address of one's own is reached
 * from this machine, so both count only on a local instance. Claude's sign-in
 * comes before the server's key, so that what the dashboard shows is what
 * answers.
 */
export function decideAiConnection<Stored extends StoredConnection>({
  chosen,
  stored,
  isLocalInstance,
  isClaudeSubscriptionRemoved,
}: AiConnectionFacts<Stored>): DecidedAiConnection<Stored> | null {
  const connections: DecidedAiConnection<Stored>[] = [...stored]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .flatMap((row) => {
      const connection = readConnectionRef(row.kind, row.provider);
      return connection ? [{ ...connection, stored: row }] : [];
    });
  if (!isClaudeSubscriptionRemoved) {
    connections.push({
      kind: "subscription",
      provider: "anthropic",
      stored: null,
    });
  }

  const usable = connections.filter((connection) =>
    isUsableHere(connection, { isLocalInstance }),
  );
  return (
    usable.find((connection) => formatConnectionRef(connection) === chosen) ??
    usable[0] ??
    null
  );
}

/** Whether this instance may run on a connection of that kind at all. */
export function isUsableHere(
  { kind, provider }: AiConnectionRef,
  { isLocalInstance }: { isLocalInstance: boolean },
) {
  return isLocalInstance || (kind === "api_key" && provider !== "custom");
}
