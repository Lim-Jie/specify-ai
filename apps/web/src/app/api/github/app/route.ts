import { claimGitHubState } from "@/app/_domains/integration/_services/github/claim-github-state";
import { createGitHubApp } from "@/app/_domains/integration/_services/github/create-github-app";
import { createGitHubConnectUrl } from "@/app/_domains/integration/_services/github/create-github-connect-url";
import type { GitHubReturn } from "@/app/_domains/integration/_types/github-return";
import { DomainError } from "@/server/errors/domain-errors";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { type NextRequest, NextResponse } from "next/server";
import { findGitHubCaller } from "../_services/find-github-caller";

/**
 * Where GitHub sends the administrator back with the App it just created. The
 * App is stored, and the connection goes on to its installation.
 */
export async function GET(req: NextRequest) {
  const baseUrl = getAuthBaseUrl();
  const endWith = (outcome: GitHubReturn) =>
    NextResponse.redirect(`${baseUrl}/integrations?github=${outcome}`);

  const caller = await findGitHubCaller(req.headers);
  // The code is not carried through a sign-in: it holds the App's keys.
  if (caller.status === "signed-out") {
    return NextResponse.redirect(
      `${baseUrl}/login?nextUrl=${encodeURIComponent(`${baseUrl}/integrations?github=app-failed`)}`,
    );
  }
  if (caller.status === "no-organization") return endWith("no-organization");
  const { owner, memberId } = caller;

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state) return endWith("app-failed");

  const claimed = await claimGitHubState({ purpose: "app", owner, state });
  if (!claimed) return endWith("expired");

  try {
    const isCreated = await createGitHubApp({
      code,
      userId: owner.userId,
      replacedAppId: claimed.replacedAppId ?? null,
    });
    if (!isCreated) return endWith("app-failed");
  } catch (error) {
    if (!(error instanceof DomainError)) {
      // The kind of failure alone: the error may carry what was being saved.
      console.error(
        "[github] The new App could not be saved:",
        error instanceof Error ? error.name : "unknown error",
      );
    }
    return endWith("app-failed");
  }

  // The administrator of the server may not manage this Organization.
  if (!memberId) return endWith("app-created");
  const url = await createGitHubConnectUrl({ owner, page: "install" });
  return url ? NextResponse.redirect(url) : endWith("app-created");
}
