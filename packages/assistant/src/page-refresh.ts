let isHandled = false;

/**
 * Whether the User refreshed the page, rather than followed a link. True once:
 * the tool may start again later on the same page, which is no refresh.
 */
export function takeRefresh() {
  if (isHandled) return false;
  isHandled = true;
  const [load] = performance.getEntriesByType("navigation");
  return (load as PerformanceNavigationTiming | undefined)?.type === "reload";
}
