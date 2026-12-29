import { findInstallingMember } from "@/app/_domains/integration/_services/find-installing-member";
import { confirmJiraApiToken } from "@/app/_domains/integration/_services/jira/confirm-jira-api-token";
import { JIRA_SITE_TAKEN } from "@/app/_domains/integration/_services/jira/jira-errors";
import { getJiraTokenStorageProblem } from "@/app/_domains/integration/_services/jira/token-crypto";
import { upsertJiraApiTokenInstallation } from "@/app/_domains/integration/_services/jira/upsert-jira-api-token-installation";
import { auth } from "@/server/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { isCloud } from "@/utils/environment/env";
import type { SubmitJiraApiTokenInput } from "./submit-jira-api-token.schema";

/**
 * Connects the Organization to Jira with a pasted API token, or replaces the
 * token of the connection it has. Atlassian is asked first, so a token that
 * does not work is never saved.
 */
export async function submitJiraApiToken({
  siteAddress: siteHost,
  email,
  apiToken,
  headers,
  userId,
}: SubmitJiraApiTokenInput & { headers: Headers; userId: string }) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });
  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }
  const organizationId = activeOrganization.id;

  const member = await findInstallingMember({ organizationId, userId });
  if (!member) {
    throw new ForbiddenError("Only owners and admins can connect Jira.");
  }

  // Atlassian does not let a hosted service collect its customers' API tokens.
  if (isCloud()) {
    throw new ForbiddenError(
      "An API token cannot be used here. Connect with Atlassian instead.",
    );
  }

  const storageProblem = getJiraTokenStorageProblem();
  if (storageProblem) throw new PreconditionFailedError(storageProblem);

  const { cloudId } = await confirmJiraApiToken({ siteHost, email, apiToken });

  const outcome = await upsertJiraApiTokenInstallation({
    organizationId,
    installedById: member.id,
    // Jira names most sites "Jira", so the name in the address tells more.
    site: { cloudId, host: siteHost, name: siteHost.split(".")[0] ?? siteHost },
    accountEmail: email,
    apiToken,
  });
  if (outcome.status === "taken") throw new ConflictError(JIRA_SITE_TAKEN);
  if (outcome.status === "other_site") {
    throw new ConflictError(
      `Your projects are linked to ${new URL(outcome.siteUrl).host}. Disconnect Jira before you connect another site.`,
    );
  }

  return { success: true };
}
