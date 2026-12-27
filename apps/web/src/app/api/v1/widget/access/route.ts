/**
 * Trades a PIN for the Reviewer token the browser keeps. The Project, the
 * Allowed origins and the limit on wrong PINs are checked here, so the service
 * stays transport-agnostic.
 */

import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import {
  checkRateLimit,
  refundRateLimit,
} from "@/server/rate-limit/check-rate-limit";
import { readJsonWithin } from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createReviewerBrowser } from "./_services/create-reviewer-browser";
import { CreateReviewerBrowserSchema } from "./_services/create-reviewer-browser.schema";

export async function POST(req: NextRequest) {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  // A right PIN would close the box and then show nothing.
  if (project.widgetConfig?.enabled === false) {
    return NextResponse.json({ error: "Widget disabled" }, { status: 403 });
  }

  const body = await readJsonWithin(req);
  if (body.failure === "too-large") return requestTooLargeResponse();

  const input = CreateReviewerBrowserSchema.safeParse(body.value);
  if (!input.success) {
    return NextResponse.json({ error: "A PIN is required" }, { status: 422 });
  }

  // Counted before the lookup, so tries sent at once cannot slip past the limit.
  const { allowed, retryAfterSeconds } = await checkRateLimit(
    project.id,
    "pin",
  );
  if (!allowed) {
    return NextResponse.json(
      {
        error: "Too many wrong PINs. Try again later.",
        code: "PIN_PAUSED",
        // Beside the header, which a page of another origin cannot read.
        retryAfterSeconds,
      },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }

  const browser = await createReviewerBrowser({
    projectId: project.id,
    pin: input.data.pin,
  });
  if (!browser) {
    return NextResponse.json(
      { error: "Invalid PIN", code: "INVALID_PIN" },
      { status: 403 },
    );
  }

  await refundRateLimit(project.id, "pin");
  return NextResponse.json(browser);
}
