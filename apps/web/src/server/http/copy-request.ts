import { NextRequest } from "next/server";

/**
 * The same request over another body. It is built from its parts because Next
 * hands a route a Proxy around the request, which the constructor refuses.
 */
export function copyRequest(request: Request, body?: BodyInit) {
  const { url, method, headers, signal } = request;
  return new NextRequest(url, { method, headers, signal, body });
}
