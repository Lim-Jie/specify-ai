import { BadRequestError } from "@/server/errors/domain-errors";
import { buildJiraBasicAuthorization } from "../../_helpers/jira/build-jira-basic-authorization";
import {
  fetchJiraAccount,
  fetchJiraCloudId,
  findJiraApiTokenGap,
  isJiraTokenWithoutScopes,
} from "./jira-api-token-client";
import { JiraRequestError } from "./jira-rest-client";

type JiraApiTokenCredentials = {
  /** Always `<name>.atlassian.net`, as `SubmitJiraApiTokenSchema` parsed it. */
  siteHost: string;
  email: string;
  apiToken: string;
};

/**
 * Tries a pasted token with real requests and answers the site it is for. What
 * is wrong with it is thrown as the sentence the person reads. No error carries
 * the token, or what Atlassian said about it.
 */
export async function confirmJiraApiToken(
  credentials: JiraApiTokenCredentials,
): Promise<{ cloudId: string }> {
  try {
    return await tryApiToken(credentials);
  } catch (error) {
    if (error instanceof BadRequestError) throw error;
    // Timed out, unreachable, or an answer this server cannot read.
    if (!(error instanceof JiraRequestError)) {
      console.error("[jira] could not check an API token", error);
    }
    throw new BadRequestError(
      error instanceof JiraRequestError && error.status === 429
        ? "Atlassian is limiting requests. Try again in a few minutes."
        : "Atlassian could not be reached. Try again in a moment.",
    );
  }
}

async function tryApiToken({
  siteHost,
  email,
  apiToken,
}: JiraApiTokenCredentials) {
  const cloudId = await fetchJiraCloudId(siteHost);
  if (!cloudId) {
    throw new BadRequestError(
      `No Jira Cloud site answers at ${siteHost}. Check the address.`,
    );
  }

  const authorization = buildJiraBasicAuthorization({ email, apiToken });
  await fetchJiraAccount(authorization, cloudId).catch(
    async (error: unknown) => {
      if (!(error instanceof JiraRequestError)) throw error;
      if (error.status === 401) {
        throw new BadRequestError(
          await explainRefusal(error, { authorization, siteHost }),
        );
      }
      if (error.status === 403 || error.status === 404) {
        throw new BadRequestError(
          `This account cannot open Jira on ${siteHost}. Give it access there, or use another account.`,
        );
      }
      throw error;
    },
  );

  const gap = await findJiraApiTokenGap(authorization, cloudId);
  if (gap === "create_issues") {
    throw new BadRequestError(
      `This account may not create issues in any project of ${siteHost}. Give it that permission, or use another account.`,
    );
  }
  if (gap) throw new BadRequestError(describeMissingScope(gap));

  return { cloudId };
}

/** Atlassian refuses a wrong token and one that may not do this alike, as 401. */
async function explainRefusal(
  refusal: JiraRequestError,
  { authorization, siteHost }: { authorization: string; siteHost: string },
) {
  if (/scope/i.test(refusal.body)) {
    return describeMissingScope("read:jira-user");
  }
  return (await isJiraTokenWithoutScopes(authorization, siteHost))
    ? "This API token was created without scopes. Create one with the steps above, then paste it here."
    : "Atlassian refused this email address and API token. Check both, and that the token has not expired.";
}

const describeMissingScope = (scope: string) =>
  `This API token lacks the scope ${scope}. Scopes cannot be added later, so create a new token with all three.`;
