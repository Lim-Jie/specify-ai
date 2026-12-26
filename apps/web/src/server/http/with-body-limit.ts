import type { NextRequest } from "next/server";
import { copyRequest } from "./copy-request";
import { readBlobWithin } from "./read-body-within";
import { requestTooLargeResponse } from "./request-too-large-response";

type Handler<Rest extends unknown[]> = (
  request: NextRequest,
  ...rest: Rest
) => Response | Promise<Response>;

/**
 * A limit for a handler that reads the body itself, such as one a library
 * exports: the body is read within `maxBytes` first, and the handler gets the
 * same request over the bytes already read.
 */
export function withBodyLimit<Rest extends unknown[]>(
  handler: Handler<Rest>,
  maxBytes: number,
  onTooLarge: (request: Request) => Response | Promise<Response> = () =>
    requestTooLargeResponse(),
): (request: Request, ...rest: Rest) => Promise<Response> {
  return async (request, ...rest) => {
    if (!request.body) return handler(copyRequest(request), ...rest);

    const body = await readBlobWithin(request, maxBytes);
    if (body.failure === "too-large") return onTooLarge(request);
    // The upload stopped halfway, so nobody is left to read an explanation.
    if (body.failure) return new Response(null, { status: 400 });

    return handler(copyRequest(request, body.value), ...rest);
  };
}
