import { deriveTicketPrefix } from "./derive-ticket-prefix";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * The prefixes a new Project may take, in order: the one its name derives, then
 * that one followed by A to Z, then AA to ZZ. A derived prefix has at most three
 * letters, so a longer candidate never equals another Project's derived one.
 * The migration that introduced ticket IDs renames clashes by the same rule.
 */
export function listTicketPrefixCandidates(projectName: string) {
  const base = deriveTicketPrefix(projectName);
  const singles = [...LETTERS].map((letter) => base + letter);
  const doubles = [...LETTERS].flatMap((first) =>
    [...LETTERS].map((second) => base + first + second),
  );
  return [base, ...singles, ...doubles];
}
