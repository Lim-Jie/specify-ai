import { auth } from "@/server/auth";
import type { LinearConnectError } from "@/app/_domains/integration/_types/linear-connect-error";
import { getLinearOAuthRedirectUri } from "@/app/_domains/integration/_services/linear/linear-client";
import { LINEAR_OAUTH_STATE_COOKIE } from "@/app/_domains/integration/_helpers/linear/oauth-state-cookie";
import {
  createOAuthState,
  setOAuthStateCookie,
} from "@/app/_domains/integration/_services/oauth-state-cookie";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";

const LINEAR_OAUTH_AUTHORIZE_URL = "https://linear.app/oauth/authorize";

export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const refuse = (error: LinearConnectError) =>
    NextResponse.redirect(`${baseUrl}/integrations?error=${error}`);

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.redirect(
      `${baseUrl}/login?nextUrl=${encodeURIComponent(`${baseUrl}/api/linear/install`)}`,
    );
  }

  const activeOrganization = await auth.api.getFullOrganization({
    headers: req.headers,
  });
  if (!activeOrganization) {
    return refuse("linear_no_active_org");
  }

  const clientId = process.env.LINEAR_CLIENT_ID;
  if (!clientId) {
    return refuse("linear_not_configured");
  }

  const state = createOAuthState();
  const redirectUri = getLinearOAuthRedirectUri();

  const authorizeUrl = new URL(LINEAR_OAUTH_AUTHORIZE_URL);
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "read,write");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("actor", "app");

  const response = NextResponse.redirect(authorizeUrl.toString());
  setOAuthStateCookie(response, LINEAR_OAUTH_STATE_COOKIE, state);
  return response;
}
