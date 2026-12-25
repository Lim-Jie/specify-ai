import { unsubscribeReviewerEmail } from "@/app/_domains/status-email/_services/unsubscribe-reviewer-email";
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
  const form = await req.formData().catch(() => null);

  if (queryToken) {
    const { unsubscribed } = await unsubscribeReviewerEmail({
      token: queryToken,
    });
    return new NextResponse(null, { status: unsubscribed ? 200 : 404 });
  }

  const token = form?.get("token");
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
