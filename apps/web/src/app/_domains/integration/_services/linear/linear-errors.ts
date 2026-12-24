import { PreconditionFailedError } from "@/server/errors/domain-errors";

/**
 * The expected Linear token failures, as second-level subclasses of the
 * vocabulary of ADR 0012. Every message below is final user copy: tRPC
 * surfaces it verbatim on the Linear screens instead of a 500.
 * `LinearRequestError` is infrastructure and stays a plain `Error`.
 */

export class LinearNotConnectedError extends PreconditionFailedError {
  constructor() {
    super("Linear is not connected.");
    this.name = "LinearNotConnectedError";
  }
}

// Thrown when Linear refuses to renew the token (access revoked, or the refresh
// token lapsed). The Installation is flipped to `reconnect_required` so the UI
// can prompt a re-authorization. An outage is never this error.
export class LinearReauthRequiredError extends PreconditionFailedError {
  constructor(readonly installationId: string) {
    super("The Linear connection needs to be re-authorized.");
    this.name = "LinearReauthRequiredError";
  }
}
