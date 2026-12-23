/**
 * The widget API's HTTP boundary for the widget config: Project resolution, the
 * Allowed origins match and the rate limit live here, so the `_services/`
 * function below stays transport-agnostic. No Reviewer token is required: a
 * Widget from before PINs sends none. One that is sent has to work, so a browser
 * whose access ended shows no Widget rather than one where nothing can be sent.
 */

import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getWidgetConfig } from "./_services/get-widget-config";

export async function GET(req: NextRequest) {
  const project = await findProjectByPublicId(req.headers.get("x-api-key"));
  if (!project) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAllowedOrigin(req.headers, project.siteUrl)) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const reviewerToken = req.headers.get("x-reviewer-token");
  const reviewer = reviewerToken
    ? await findReviewerByToken(reviewerToken, project.id)
    : null;
  if (reviewerToken && !reviewer) {
    return NextResponse.json(
      { error: "Invalid reviewer token" },
      { status: 403 },
    );
  }

  // Counted per Reviewer, so neither another Reviewer's reads nor requests
  // anyone can send without a token use up theirs and hide their Widget.
  const { allowed } = await checkRateLimit(reviewer?.id ?? project.id, "read");
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again later." },
      { status: 429 },
    );
  }

  const config = await getWidgetConfig({
    organizationId: project.organizationId,
    widgetConfig: project.widgetConfig,
  });

  return NextResponse.json(config);
}
