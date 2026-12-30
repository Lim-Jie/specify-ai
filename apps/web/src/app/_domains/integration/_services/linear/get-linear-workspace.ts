import {
  BadRequestError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import {
  ForbiddenLinearError,
  LinearError,
  RatelimitedLinearError,
} from "@linear/sdk";
import type { LinearOrganizationSummary } from "./find-linear-organization";
import { getLinearClient } from "./linear-client";
import { isLinearRefusal } from "./linear-errors";

const ANSWER_WITHIN_MS = 10_000;

const WORKSPACE_QUERY = `query LinearWorkspace {
  viewer { name }
  organization { id name urlKey }
}`;

type WorkspaceAnswer = {
  viewer: { name: string };
  organization: LinearOrganizationSummary;
};

/**
 * Asks Linear whose API key this is and which workspace it opens. Every failure
 * is final user copy, and none of them carries the key.
 */
export async function getLinearWorkspace(apiKey: string) {
  const client = getLinearClient(
    { apiKey },
    { signal: AbortSignal.timeout(ANSWER_WITHIN_MS) },
  );

  try {
    const { data } = await client.client.rawRequest<
      WorkspaceAnswer,
      Record<string, never>
    >(WORKSPACE_QUERY);
    if (data) {
      const { viewer, organization } = data;
      return { keyOwnerName: viewer.name, organization };
    }
  } catch (error) {
    throw describeFailure(error);
  }
  throw describeFailure(null);
}

export type GetLinearWorkspaceOutput = Awaited<
  ReturnType<typeof getLinearWorkspace>
>;

function describeFailure(error: unknown) {
  if (isLinearRefusal(error)) {
    return new BadRequestError(
      error instanceof ForbiddenLinearError
        ? "This API key cannot read your workspace. Create one with the Read permission, or with full access."
        : "Linear does not accept this API key. Check that you copied all of it, or create a new one.",
    );
  }
  if (error instanceof RatelimitedLinearError) {
    return new PreconditionFailedError(
      "Linear receives too many requests from this account at the moment. Try again in a few minutes.",
    );
  }
  // The SDK's message can quote the request, so only its kind is logged.
  console.warn(
    "[linear] the API key could not be checked:",
    error instanceof LinearError
      ? { type: error.type, status: error.status }
      : "no answer",
  );
  return new PreconditionFailedError(
    "Linear did not answer. Check that this server can reach api.linear.app, then try again.",
  );
}
