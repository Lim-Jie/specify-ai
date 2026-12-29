import {
  type ChatGptOutcome,
  completeChatGptSignIn,
} from "@/app/_domains/voice/_services/chatgpt/complete-chatgpt-sign-in";
import { auth } from "@/server/auth";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { getAppUrl } from "@/utils/url/get-app-url";

const INTEGRATIONS = "/integrations";

/**
 * GET /api/chatgpt/callback: where OpenAI sends the browser after a sign-in with
 * ChatGPT. That is always 127.0.0.1, and the dashboard may be open under another
 * name of this computer, with its session: the visit goes on there first.
 */
export async function GET(req: Request) {
  // A plan is used on somebody's own computer only, so a server has no callback.
  if (!isLocalInstance()) return new Response(null, { status: 404 });

  const { searchParams, search } = new URL(req.url);
  // Asked by the dashboard itself, before it sends anybody away.
  if (searchParams.has("ping")) {
    return Response.json({ service: "specify" });
  }

  const dashboard = new URL(getAppUrl());
  if (req.headers.get("host") !== dashboard.host) {
    return redirectTo(new URL(`/api/chatgpt/callback${search}`, dashboard));
  }

  const session = await auth.api.getSession({ headers: req.headers });
  const { outcome, returnTo } = await completeChatGptSignIn({
    params: searchParams,
    userId: session?.user.id ?? null,
  });
  return redirectTo(describeReturn(dashboard, returnTo, outcome));
}

function describeReturn(
  dashboard: URL,
  returnTo: string | null,
  outcome: ChatGptOutcome,
) {
  const url = new URL(returnTo ?? INTEGRATIONS, dashboard);
  url.searchParams.set("chatgpt", outcome);
  return url;
}

// The address carries a code, which no other page and no cache should see.
function redirectTo(url: URL) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
