import { findGitHubApp } from "@/app/_domains/integration/_services/github/find-github-app";
import { handleGitHubWebhook } from "@/app/_domains/integration/_services/github/handle-github-webhook";
import { verifyWebhookSignature } from "@/app/_domains/integration/_helpers/github/verify-webhook-signature";
import { readTextWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { DELIVERY_MAX_BYTES } from "../_helpers/delivery-max-bytes";

export async function POST(req: NextRequest) {
  const body = await readTextWithin(req, DELIVERY_MAX_BYTES);
  if (body.failure === "too-large") return requestTooLargeResponse();
  const rawBody = body.value ?? "";
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const app = await findGitHubApp();

  // Without a secret no delivery can be told from a forged one.
  if (
    !app?.webhookSecret ||
    !verifyWebhookSignature(rawBody, signature, app.webhookSecret)
  ) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const outcome = await handleGitHubWebhook({
    event: req.headers.get("x-github-event"),
    deliveryId: req.headers.get("x-github-delivery"),
    payload,
  });

  if (outcome.status === "skipped") {
    return NextResponse.json({ ok: true, skipped: outcome.reason });
  }

  // An ignored delivery answers exactly like an accepted one: GitHub is told
  // the delivery arrived, and the reason stays in the outcome rather than the
  // body. A 4xx here would start a retry storm on a delivery we never want.
  return NextResponse.json({ ok: true });
}
