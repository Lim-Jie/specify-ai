import { createGitHubConnectUrl } from "@/app/_domains/integration/_services/github/create-github-connect-url";
import { listGitHubAccountChoices } from "@/app/_domains/integration/_services/github/list-github-account-choices";
import type { GitHubReturn } from "@/app/_domains/integration/_types/github-return";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";
import { findGitHubCaller } from "../_services/find-github-caller";

/**
 * Starts the connection. It authorizes first, because an App that is already
 * installed cannot be installed again: that is how a disconnected account comes
 * back. `choice` is the key of an account picked from those the authorization
 * found, and `account=other` adds the App to one more. A key that is unknown or
 * too old attaches nothing: it leads to a new choice.
 */
export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const endWith = (outcome: GitHubReturn) =>
    NextResponse.redirect(`${baseUrl}/integrations?github=${outcome}`);

  const caller = await findGitHubCaller(req.headers);
  if (caller.status === "signed-out") {
    return NextResponse.redirect(
      `${baseUrl}/login?nextUrl=${encodeURIComponent(`${baseUrl}/api/github/install`)}`,
    );
  }
  if (caller.status === "no-organization") return endWith("no-organization");
  if (!caller.memberId) return endWith("forbidden");

  const { owner } = caller;
  const { searchParams } = req.nextUrl;
  const key = searchParams.get("choice");
  const choices = key ? await listGitHubAccountChoices(owner) : [];

  const url = await createGitHubConnectUrl({
    owner,
    page: searchParams.get("account") === "other" ? "install" : "authorize",
    installationId: choices.find((choice) => choice.key === key)
      ?.installationId,
  });
  return url ? NextResponse.redirect(url) : endWith("app-unavailable");
}
