import { claimGitHubState } from "@/app/_domains/integration/_services/github/claim-github-state";
import { completeGitHubConnection } from "@/app/_domains/integration/_services/github/complete-github-connection";
import { createGitHubConnectUrl } from "@/app/_domains/integration/_services/github/create-github-connect-url";
import type { GitHubReturn } from "@/app/_domains/integration/_types/github-return";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";
import { findGitHubCaller } from "../_services/find-github-caller";

const RETURN_PARAMETERS = [
  "code",
  "state",
  "installation_id",
  "setup_action",
  "error",
];

/**
 * Where GitHub sends people back, after an installation (the App's Setup URL)
 * and after an authorization (its Callback URL).
 */
export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const endWith = (outcome: GitHubReturn) =>
    NextResponse.redirect(`${baseUrl}/integrations?github=${outcome}`);
  const { searchParams } = req.nextUrl;

  const caller = await findGitHubCaller(req.headers);
  if (caller.status === "signed-out") {
    const parameters = new URLSearchParams(
      RETURN_PARAMETERS.flatMap((name) => {
        const value = searchParams.get(name);
        return value === null ? [] : [[name, value]];
      }),
    );
    // Rebuilt on baseUrl: behind a tunnel the request names another host.
    const returnUrl = `${baseUrl}/api/github/setup?${parameters}`;
    return NextResponse.redirect(
      `${baseUrl}/login?nextUrl=${encodeURIComponent(returnUrl)}`,
    );
  }
  if (caller.status === "no-organization") return endWith("no-organization");
  const { owner, memberId } = caller;
  if (!memberId) return endWith("forbidden");

  // An owner of the GitHub organization has yet to approve the installation.
  if (searchParams.get("setup_action") === "request") {
    return endWith("requested");
  }

  const state = searchParams.get("state");
  if (!state) {
    // GitHub sends none after an installation started on its own pages, and may
    // drop it when the App asks for the authorization itself. Such a return
    // proves nothing, so the connection starts over from here.
    return searchParams.has("installation_id")
      ? NextResponse.redirect(`${baseUrl}/api/github/install`)
      : endWith("expired");
  }

  const claimed = await claimGitHubState({ purpose: "connect", owner, state });
  if (!claimed) return endWith("expired");
  if (searchParams.has("error")) return endWith("declined");

  const installationId =
    claimed.installationId ??
    (Number.parseInt(searchParams.get("installation_id") ?? "", 10) ||
      undefined);
  const code = searchParams.get("code");

  if (!code) {
    if (!installationId) return endWith("unverified");
    const url = await createGitHubConnectUrl({
      owner,
      page: "authorize",
      installationId,
    });
    return url ? NextResponse.redirect(url) : endWith("app-unavailable");
  }

  let outcome;
  try {
    outcome = await completeGitHubConnection({
      code,
      owner,
      memberId,
      installationId,
    });
  } catch (error) {
    // The message alone: an error from GitHub also carries the request.
    console.error(
      "[github] The connection could not be completed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return endWith("failed");
  }
  if (outcome !== "not-installed") return endWith(outcome);

  const url = await createGitHubConnectUrl({ owner, page: "install" });
  return url ? NextResponse.redirect(url) : endWith("app-unavailable");
}
