import { TrelloRequestError } from "@/app/_domains/integration/_services/trello/trello-request-error";
import {
  BadRequestError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";

/**
 * What to tell the User when Trello did not accept the API key and the token,
 * with neither in it. Trello answers `invalid key` or `invalid token`, as text.
 */
export function toTrelloKeyError(error: unknown, token: string) {
  const status = error instanceof TrelloRequestError ? error.status : null;

  if (error instanceof TrelloRequestError && status === 401) {
    if (/invalid key/i.test(error.body)) {
      return new BadRequestError(
        "Trello does not know this API key. Copy it again from the Trello Auth tab of your app.",
      );
    }
    // A token starts with ATTA, while the secret has 64 hexadecimal digits.
    return new BadRequestError(
      /^[0-9a-f]{64}$/i.test(token)
        ? "Trello does not accept this token. It looks like the secret shown next to the API key. Allow access in Trello, and paste the token it then shows."
        : "Trello does not accept this token. It may be incomplete, revoked, or made for another API key. Allow access in Trello again, and paste the new token.",
    );
  }

  if (status === 403) {
    return new BadRequestError(
      "Trello refused access for this account. Allow access as a member who can open your boards.",
    );
  }

  if (status === 429) {
    return new PreconditionFailedError(
      "Trello has received too many requests for now. Wait 15 minutes, then try again.",
    );
  }

  console.error("[trello] could not check an API key", error);
  return new PreconditionFailedError(
    "Trello could not be reached from this server. Nothing was saved. Try again in a few minutes.",
  );
}
