import { withBodyLimit } from "@/server/http/with-body-limit";
import { createContext } from "@/server/trpc/context";
import { logTRPCError } from "@/server/trpc/log-trpc-error";
import { appRouter } from "@/server/trpc/routers/_app";
import { toTooLargeRequest } from "@/server/trpc/to-too-large-request";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";

// The dashboard sends form values and lists of ids, and its files go to
// storage. The longest list is a bulk action's: this holds some 13,000 ids.
const TRPC_BODY_MAX_BYTES = 512 * 1024;

const respond = (req: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext,
    onError: logTRPCError,
  });

const handler = withBodyLimit(respond, TRPC_BODY_MAX_BYTES, (request) =>
  respond(toTooLargeRequest(request)),
);

export { handler as GET, handler as POST };
