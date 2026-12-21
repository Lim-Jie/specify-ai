/** An agent that was cut off never marked its conversation as ended. */
export const QUIET_FOR_MS = 10 * 60 * 1000;

/**
 * Whether a conversation nobody ended is still going on, going by when
 * something last happened in it.
 */
export function isConversationLive(
  lastActivityAt: Date | null,
  now: number,
): boolean {
  return (
    lastActivityAt !== null && now - lastActivityAt.getTime() < QUIET_FOR_MS
  );
}
