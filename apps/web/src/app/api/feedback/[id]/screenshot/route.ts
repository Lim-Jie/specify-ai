/**
 * The lasting address a Tracker Issue shows a Feedback's screenshot at. Its
 * readers may have no dashboard login and GitHub fetches the image through its
 * own proxy, so the address carries a token instead of asking for a session,
 * and each visit redirects to a freshly signed URL of the stored file.
 */

import {
  isScreenshotLinkToken,
  type ScreenshotKind,
} from "@/app/_domains/integration/_helpers/screenshot-link";
import { getSignedAssetUrl } from "@/server/storage/get-signed-asset-url";
import { findFeedbackScreenshot } from "./_services/find-feedback-screenshot";

type RouteParams = { params: Promise<{ id: string }> };

// The redirect may be cached for less time than the signed URL lives, so a
// cached redirect still opens.
const SIGNED_URL_EXPIRES_IN = 3600;
const REDIRECT_MAX_AGE = 600;

function readKind(value: string | null): ScreenshotKind | null {
  return value === "before" || value === "after" ? value : null;
}

// GET /api/feedback/:id/screenshot?kind=before|after&token=...
export async function GET(req: Request, { params }: RouteParams) {
  const { id } = await params;
  const searchParams = new URL(req.url).searchParams;
  const kind = readKind(searchParams.get("kind"));
  const token = searchParams.get("token");

  // One answer for a wrong token and a missing file, so a guess learns nothing.
  if (!kind || !token || !isScreenshotLinkToken(id, kind, token)) {
    return new Response(null, { status: 404 });
  }

  const screenshot = await findFeedbackScreenshot({ feedbackId: id, kind });
  if (!screenshot) return new Response(null, { status: 404 });

  return new Response(null, {
    status: 302,
    headers: {
      Location: await getSignedAssetUrl(screenshot, SIGNED_URL_EXPIRES_IN),
      "Cache-Control": `private, max-age=${REDIRECT_MAX_AGE}`,
      "Referrer-Policy": "no-referrer",
    },
  });
}
