import { withoutAccessParam } from "@workspace/widget-core";

/** Same path and query, whatever the fragment. */
export function isSamePage(a: string, b: string) {
  const left = new URL(withoutAccessParam(a));
  const right = new URL(withoutAccessParam(b));
  return (
    left.origin === right.origin &&
    left.pathname === right.pathname &&
    left.search === right.search
  );
}
