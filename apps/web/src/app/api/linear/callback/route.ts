import { findInstallingMember } from "@/app/_domains/integration/_services/find-installing-member";
import { findLinearOrganization } from "@/app/_domains/integration/_services/linear/find-linear-organization";
import {
  exchangeOAuthCode,
  getLinearOAuthRedirectUri,
} from "@/app/_domains/integration/_services/linear/linear-client";
import { LinearWorkspaceTakenError } from "@/app/_domains/integration/_services/linear/linear-errors";
import type { LinearConnectError } from "@/app/_domains/integration/_types/linear-connect-error";
import { upsertLinearInstallation } from "@/app/_domains/integration/_services/linear/upsert-linear-installation";
import { LINEAR_OAUTH_STATE_COOKIE } from "@/app/_domains/integration/_helpers/linear/oauth-state-cookie";
import {
  clearOAuthStateCookie,
  isValidOAuthState,
} from "@/app/_domains/integration/_services/oauth-state-cookie";
import { auth } from "@/server/auth";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const integrationsUrl = `${baseUrl}/integrations`;
  const refuse = (error: LinearConnectError) =>
    NextResponse.redirect(`${integrationsUrl}?error=${error}`);
  const { searchParams } = req.nextUrl;

  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    return refuse(`linear_oauth_${encodeURIComponent(error)}`);
  }

  if (!code || !stateParam) {
    return refuse("linear_missing_code_or_state");
  }

  if (!isValidOAuthState(req, LINEAR_OAUTH_STATE_COOKIE, stateParam)) {
    return refuse("linear_state_mismatch");
  }

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return refuse("linear_not_authenticated");
  }

  const activeOrganization = await auth.api.getFullOrganization({
    headers: req.headers,
  });
  if (!activeOrganization) {
    return refuse("linear_no_active_org");
  }

  const installingMember = await findInstallingMember({
    organizationId: activeOrganization.id,
    userId: session.user.id,
  });
  if (!installingMember) {
    return refuse("linear_insufficient_role");
  }

  let tokens;
  try {
    tokens = await exchangeOAuthCode(code, getLinearOAuthRedirectUri());
  } catch {
    return refuse("linear_token_exchange_failed");
  }

  const organization = await findLinearOrganization(tokens.access_token);
  if (!organization) {
    return refuse("linear_org_fetch_failed");
  }

  try {
    await upsertLinearInstallation({
      organizationId: activeOrganization.id,
      installedById: installingMember.id,
      organization,
      grant: { tokens },
    });
  } catch (error) {
    if (!(error instanceof LinearWorkspaceTakenError)) throw error;
    return refuse("linear_workspace_taken");
  }

  const response = NextResponse.redirect(`${integrationsUrl}?linear=connected`);
  clearOAuthStateCookie(response, LINEAR_OAUTH_STATE_COOKIE);
  return response;
}
