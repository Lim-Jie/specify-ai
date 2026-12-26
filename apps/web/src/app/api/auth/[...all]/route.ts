import { auth } from "@/server/auth";
import { withBodyLimit } from "@/server/http/with-body-limit";
import { toNextJsHandler } from "better-auth/next-js";

// Sign-in forms are small; the largest body is a Stripe webhook event, which
// carries one Stripe object.
const AUTH_BODY_MAX_BYTES = 1024 * 1024;

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;
export const POST = withBodyLimit(handlers.POST, AUTH_BODY_MAX_BYTES, () =>
  // The shape of Better Auth's own errors.
  Response.json(
    { code: "PAYLOAD_TOO_LARGE", message: "The request is too large." },
    { status: 413 },
  ),
);
