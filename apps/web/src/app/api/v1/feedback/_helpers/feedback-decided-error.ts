import { ConflictError } from "@/server/errors/domain-errors";
import { isMissingRowError } from "@/utils/error/is-missing-row-error";

/** The widget's answer to an edit or a delete once the Feedback is not `new`. */
export function feedbackDecidedError() {
  return new ConflictError(
    "The team has already reviewed this feedback, so it can no longer be changed.",
  );
}

/** For a write guarded on `new`: no row left means the team decided since the read. */
export function rethrowAsDecided(error: unknown): never {
  throw isMissingRowError(error) ? feedbackDecidedError() : error;
}
