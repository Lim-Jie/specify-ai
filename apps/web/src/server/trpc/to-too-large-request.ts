import { copyRequest } from "@/server/http/copy-request";
import { TRPCError } from "@trpc/server";

/**
 * The request over a body that fails with tRPC's own 413. tRPC formats what
 * goes wrong while it reads the inputs, so the client gets an error it can
 * parse, one per call of a batch.
 */
export function toTooLargeRequest(request: Request) {
  const body = new ReadableStream({
    start(controller) {
      controller.error(
        new TRPCError({
          code: "PAYLOAD_TOO_LARGE",
          message: "The request is too large.",
        }),
      );
    },
  });
  return copyRequest(request, body);
}
