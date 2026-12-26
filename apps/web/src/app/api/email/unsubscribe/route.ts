import { unsubscribeReviewerEmail } from "@/app/_domains/status-email/_services/unsubscribe-reviewer-email";
import {
  URL_ENCODED_FORM_MAX_BYTES,
  readFormDataWithin,
} from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { getAppUrl } from "@/utils/url/get-app-url";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * POST /api/email/unsubscribe: two callers. A mail client's one-click
 * unsubscribe (RFC 8058) posts `List-Unsubscribe=One-Click` to the address of
 * the `List-Unsubscribe` header, which carries the token, and gets a plain
 * answer. The button of the unsubscribe page posts the token in the form, and
 * is sent back to the page. GET has no handler, so opening a link changes
 * nothing.
 */
export async function POST(req: NextRequest) {
  const queryToken = req.nextUrl.searchParams.get("token");
  if (queryToken) {
    const { unsubscribed } = await unsubscribeReviewerEmail({
      token: queryToken,
    });
    return new NextResponse(null, { status: unsubscribed ? 200 : 404 });
  }

  const form = await readFormDataWithin(req, URL_ENCODED_FORM_MAX_BYTES);
  if (form.failure === "too-large") return requestTooLargeResponse();

  const token = form.value?.get("token");
  const { unsubscribed } =
    typeof token === "string" && token
      ? await unsubscribeReviewerEmail({ token })
      : { unsubscribed: false };

  const result = new URLSearchParams({
    result: unsubscribed ? "unsubscribed" : "invalid",
  });
  return NextResponse.redirect(
    `${getAppUrl()}/email/unsubscribe?${result.toString()}`,
    303,
  );
}
