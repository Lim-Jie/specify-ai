import { confirmReviewerEmail } from "@/app/_domains/status-email/_services/confirm-reviewer-email";
import {
  URL_ENCODED_FORM_MAX_BYTES,
  readFormDataWithin,
} from "@/server/http/read-body-within";
import { requestTooLargeResponse } from "@/server/http/request-too-large-response";
import { getAppUrl } from "@/utils/url/get-app-url";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// POST /api/email/confirm: the button of the confirmation page. GET has no
// handler, so opening the link changes nothing.
export async function POST(req: NextRequest) {
  const form = await readFormDataWithin(req, URL_ENCODED_FORM_MAX_BYTES);
  if (form.failure === "too-large") return requestTooLargeResponse();

  const token = form.value?.get("token");
  const { confirmed } =
    typeof token === "string" && token
      ? await confirmReviewerEmail({ token })
      : { confirmed: false };

  const result = new URLSearchParams({
    result: confirmed ? "confirmed" : "invalid",
  });
  return NextResponse.redirect(
    `${getAppUrl()}/email/confirm?${result.toString()}`,
    303,
  );
}
