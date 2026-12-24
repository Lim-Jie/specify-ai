/**
 * Linear answered a request with something we cannot use. Infrastructure, like
 * the existing `JiraRequestError`: a plain `Error` subclass, never a
 * `DomainError`, so a durable function keeps retrying it and a transport keeps
 * masking it (ADR 0012). An HTTP answer carries its status, so token access can
 * tell a refused grant from an outage.
 */
export class LinearRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LinearRequestError";
  }
}
