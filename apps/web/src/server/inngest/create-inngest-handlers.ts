import "server-only";

import { getAppUrl } from "@/utils/url/get-app-url";
import type { Inngest, InngestFunction } from "inngest";
import { serve, type RequestHandler } from "inngest/next";
import { NextRequest } from "next/server";
import { z } from "zod";

// The library sets it on its answer to a request whose signature it accepted.
const SIGNATURE_HEADER = "x-inngest-signature";

const FailureSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
});

/**
 * Where Inngest is told to call this server. Without it, the library takes the
 * address from the `Host` header of the request that asks for a registration.
 */
function getServeOrigin() {
  const origin = process.env.INNGEST_SERVE_ORIGIN?.trim();
  if (origin) return origin;
  // In development the port varies. Vercel refuses a host that is not one of the
  // project's, and each of its deployments registers an address of its own.
  if (process.env.NODE_ENV !== "production" || process.env.VERCEL) return;
  return getAppUrl();
}

// The registered address keeps the query of the request that asked for it, and
// some parameters change what every later call to that address does.
async function keepOnlyDeployId(request: NextRequest) {
  const url = new URL(request.url);
  const deployId = url.searchParams.get("deployId");
  url.search = deployId ? `?${new URLSearchParams({ deployId })}` : "";
  const body = await request.text();
  return new NextRequest(url, {
    method: request.method,
    headers: request.headers,
    body,
  });
}

// The library answers a failure with its stack trace, which names files of the
// server. Inngest still gets it, to show in its dashboard.
function withoutStackTrace(handler: RequestHandler): RequestHandler {
  return async (request, context) => {
    const response = await handler(request, context);
    if (
      response.ok ||
      response.headers.has(SIGNATURE_HEADER) ||
      process.env.NODE_ENV !== "production"
    ) {
      return response;
    }
    const failure = FailureSchema.parse(await response.json());
    return Response.json(failure, {
      status: response.status,
      headers: response.headers,
    });
  };
}

/** The handlers of the route where Inngest registers the jobs and runs them. */
export function createInngestHandlers({
  client,
  functions,
}: {
  client: Inngest.Any;
  functions: readonly InngestFunction.Any[];
}) {
  const handlers = serve({ client, functions, serveOrigin: getServeOrigin() });
  return {
    GET: handlers.GET,
    POST: withoutStackTrace(handlers.POST),
    PUT: withoutStackTrace(async (request, context) =>
      handlers.PUT(await keepOnlyDeployId(request), context),
    ),
  };
}
