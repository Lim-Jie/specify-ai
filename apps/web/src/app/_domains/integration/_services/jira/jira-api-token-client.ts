// What Specify asks Atlassian about a pasted API token: which site it is for,
// whose it is, and what it may do.

import { z } from "zod";
import {
  isJiraUnauthorizedError,
  jiraRequest,
  JiraRequestError,
} from "./jira-rest-client";

/** The scopes a pasted token needs, each checked before it is saved. */
export const JIRA_API_TOKEN_SCOPES = [
  "read:jira-user",
  "read:jira-work",
  "write:jira-work",
] as const;

type JiraApiTokenScope = (typeof JIRA_API_TOKEN_SCOPES)[number];

const SITE_TIMEOUT_MS = 10_000;

const TenantInfo = z.object({ cloudId: z.string().regex(/^[\w-]{1,128}$/) });
const Account = z.object({ accountId: z.string() });
const Permissions = z.object({
  permissions: z.object({
    CREATE_ISSUES: z.object({ havePermission: z.boolean() }),
  }),
});

/**
 * The cloudId of a site, or null when no Jira Cloud site has that address.
 * `siteHost` is always `<name>.atlassian.net`, built by the caller, and a
 * redirect is an answer of its own: it is never followed to another host.
 */
export async function fetchJiraCloudId(
  siteHost: string,
): Promise<string | null> {
  const path = "/_edge/tenant_info";
  const res = await fetch(`https://${siteHost}${path}`, {
    redirect: "manual",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(SITE_TIMEOUT_MS),
  });
  if (res.status >= 500 || res.status === 429) {
    throw new JiraRequestError(res.status, "", path);
  }
  if (!res.ok) return null;

  const info = TenantInfo.safeParse(await res.json().catch(() => null));
  return info.success ? info.data.cloudId : null;
}

/** The account Atlassian accepts this authorization for. A dead one is a 401. */
export async function fetchJiraAccount(authorization: string, cloudId: string) {
  return Account.parse(
    await jiraRequest(authorization, cloudId, "/rest/api/3/myself"),
  );
}

/**
 * Whether the site itself accepts a token that the gateway refused. Only a
 * token created without scopes does that.
 */
export async function isJiraTokenWithoutScopes(
  authorization: string,
  siteHost: string,
): Promise<boolean> {
  const res = await fetch(`https://${siteHost}/rest/api/3/myself`, {
    redirect: "manual",
    headers: { Authorization: authorization, Accept: "application/json" },
    signal: AbortSignal.timeout(SITE_TIMEOUT_MS),
  });
  return (
    res.ok && Account.safeParse(await res.json().catch(() => null)).success
  );
}

/**
 * What a token of a known account cannot do yet, or null when it can do all
 * Specify asks. The gateway answers 401 for a missing scope, so each scope is
 * tried with a request that needs it.
 */
export async function findJiraApiTokenGap(
  authorization: string,
  cloudId: string,
): Promise<JiraApiTokenScope | "create_issues" | null> {
  let permissions: unknown;
  try {
    permissions = await jiraRequest(
      authorization,
      cloudId,
      "/rest/api/3/mypermissions?permissions=CREATE_ISSUES",
    );
  } catch (error) {
    if (isJiraUnauthorizedError(error)) return "read:jira-work";
    throw error;
  }

  try {
    // Names no project, so Jira refuses it as incomplete and creates nothing.
    // The gateway checks the scope before Jira reads it.
    await jiraRequest(authorization, cloudId, "/rest/api/3/issue", {
      method: "POST",
      body: { fields: {} },
    });
  } catch (error) {
    if (isJiraUnauthorizedError(error)) return "write:jira-work";
    if (!(error instanceof JiraRequestError) || error.status >= 429) {
      throw error;
    }
  }

  const { CREATE_ISSUES } = Permissions.parse(permissions).permissions;
  return CREATE_ISSUES.havePermission ? null : "create_issues";
}
