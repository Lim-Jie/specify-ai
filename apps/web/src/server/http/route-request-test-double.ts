import { NextRequest } from "next/server";

/**
 * A request as Next hands it to a route: behind a Proxy, whose properties can
 * be read but which `new Request(request)` cannot copy.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */
export function routeRequest(url: string, init?: RequestInit): NextRequest {
  const { signal, ...rest } = init ?? {};
  return new Proxy(
    new NextRequest(url, { ...rest, signal: signal ?? undefined }),
    {
      get(target, property) {
        const value: unknown = Reflect.get(target, property, target);
        return typeof value === "function"
          ? (value.bind(target) as unknown)
          : value;
      },
    },
  );
}
