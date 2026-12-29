import {
  ConflictError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import {
  AuthenticationLinearError,
  ForbiddenLinearError,
  InvalidInputLinearError,
} from "@linear/sdk";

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

// Thrown when Linear no longer accepts the pasted API key: it was deleted, or
// its owner lost access. The Installation is flipped to `reconnect_required`.
export class LinearKeyRefusedError extends PreconditionFailedError {
  constructor() {
    super(
      "Linear no longer accepts the API key. Paste a new one on the Integrations page.",
    );
    this.name = "LinearKeyRefusedError";
  }
}

// Thrown when Linear accepts the API key but not for what was asked. Which
// permissions a key has cannot be read, so this is how a missing one shows.
export class LinearPermissionError extends PreconditionFailedError {
  constructor() {
    super(
      "The Linear API key does not have the permission for this. Replace it with one that can create and update issues.",
    );
    this.name = "LinearPermissionError";
  }
}

// Thrown when the linked team is gone, or outside the teams of the API key:
// Linear answers both the same way.
export class LinearTeamUnavailableError extends PreconditionFailedError {
  constructor() {
    super(
      "The linked Linear team was deleted, or this connection has no access to it.",
    );
    this.name = "LinearTeamUnavailableError";
  }
}

// One Linear workspace belongs to one Organization. The message never says
// which other one has it.
export class LinearWorkspaceTakenError extends ConflictError {
  constructor() {
    super(
      "This Linear workspace is already connected to another Specify organization. Disconnect it there first, or use another workspace.",
    );
    this.name = "LinearWorkspaceTakenError";
  }
}

/** Linear answers what it does not have, or does not show, with an invalid input error. */
export function isLinearNotFoundError(error: unknown): boolean {
  return (
    error instanceof InvalidInputLinearError &&
    /entity not found/i.test(error.message)
  );
}

/**
 * Linear refused who is asking, in its own words. The SDK also files any 4xx
 * without them here, such as the page of a proxy, which says nothing about a key.
 */
export function isLinearRefusal(
  error: unknown,
): error is AuthenticationLinearError | ForbiddenLinearError {
  return (
    (error instanceof AuthenticationLinearError ||
      error instanceof ForbiddenLinearError) &&
    !!error.errors?.length
  );
}
