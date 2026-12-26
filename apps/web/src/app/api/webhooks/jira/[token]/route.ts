import { findJiraInstallationByWebhookToken } from "@/app/_domains/integration/_services/jira/find-jira-installation-by-webhook-token";
import { handleJiraWebhook } from "@/app/_domains/integration/_services/jira/handle-jira-webhook";
import { verifyJiraWebhookToken } from "@/app/_domains/integration/_helpers/jira/verify-webhook-token";
import { readTextWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { type NextRequest, NextResponse } from "next/server";

type RouteParams = { params: Promise<{ token: string }> };

// Jira documents no maximum. A delivery describes one change, so this leaves
// it plenty of room.
const DELIVERY_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Inbound Jira Cloud webhooks.
 *
 * A delivery is authentic when the unguessable per-installation token in the
 * path names an Installation and the bearer JWT Atlassian sends verifies
 * against the client secret. The receiver still treats the body as an
 * untrusted hint and reads the issue back from Jira. The route owns both checks
 * and the HTTP mapping; everything after them belongs to the orchestration
 * service.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  const { token } = await params;

  const installation = await findJiraInstallationByWebhookToken(token);

  if (!installation) {
    return NextResponse.json({ error: "Unknown webhook" }, { status: 401 });
  }

  let tokenValid: boolean;
  try {
    tokenValid = verifyJiraWebhookToken(
      req.headers.get("authorization"),
      installation.cloudId,
    );
  } catch (e) {
    console.error("[jira-webhook] verifier threw", e);
    return NextResponse.json(
      { error: "webhook secret not configured" },
      { status: 500 },
    );
  }
  if (!tokenValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const body = await readTextWithin(req, DELIVERY_MAX_BYTES);
  if (body.failure === "too-large") return requestTooLargeResponse();
  const rawBody = body.value ?? "";

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const outcome = await handleJiraWebhook({
    installationId: installation.id,
    deliveryId: req.headers.get("x-atlassian-webhook-identifier"),
    rawBody,
    payload,
  });

  if (outcome.status === "skipped") {
    return NextResponse.json({ ok: true, skipped: outcome.reason });
  }

  // Like Linear and unlike GitHub, Jira's ignored deliveries carry their reason
  // in the body. It is echoed verbatim so an already registered webhook sees no
  // difference.
  if (outcome.status === "ignored") {
    return NextResponse.json({ ok: true, ignored: outcome.reason });
  }

  return NextResponse.json({ ok: true });
}
