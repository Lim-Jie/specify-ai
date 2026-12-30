import { auth } from "@/server/auth";
import { findInstallingMember } from "@/app/_domains/integration/_services/find-installing-member";
import { SLACK_OAUTH_STATE_COOKIE } from "@/app/_domains/integration/_helpers/slack/oauth-state-cookie";
import { exchangeOAuthCode } from "@/app/_domains/integration/_services/slack/slack-client";
import { upsertSlackInstallation } from "@/app/_domains/integration/_services/slack/upsert-slack-installation";
import type { SlackReturnError } from "@/app/_domains/integration/_types/slack-return-error";
import { ConflictError } from "@/server/errors/domain-errors";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const integrationsUrl = `${baseUrl}/integrations`;
  const refuse = (error: SlackReturnError) =>
    NextResponse.redirect(`${integrationsUrl}?error=${error}`);
  const { searchParams } = req.nextUrl;

  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    return refuse(
      error === "access_denied" ? "slack_cancelled" : "slack_failed",
    );
  }

  if (!code || !stateParam) {
    return refuse("slack_failed");
  }

  const stateCookie = req.cookies.get(SLACK_OAUTH_STATE_COOKIE)?.value;
  if (!stateCookie || stateCookie !== stateParam) {
    return refuse("slack_expired");
  }

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return refuse("slack_expired");
  }

  const activeOrganization = await auth.api.getFullOrganization({
    headers: req.headers,
  });
  if (!activeOrganization) {
    return refuse("slack_no_organization");
  }

  const installingMember = await findInstallingMember({
    organizationId: activeOrganization.id,
    userId: session.user.id,
  });
  if (!installingMember) {
    return refuse("slack_forbidden");
  }

  let grant;
  try {
    grant = await exchangeOAuthCode({
      code,
      redirectUri: `${baseUrl}/api/slack/callback`,
    });
  } catch {
    return refuse("slack_failed");
  }

  try {
    await upsertSlackInstallation({
      organizationId: activeOrganization.id,
      installedById: installingMember.id,
      grant,
      connectionMethod: "oauth",
    });
  } catch (error) {
    if (error instanceof ConflictError) return refuse("slack_workspace_taken");
    throw error;
  }

  const response = NextResponse.redirect(`${integrationsUrl}?slack=connected`);
  response.cookies.delete(SLACK_OAUTH_STATE_COOKIE);
  return response;
}
