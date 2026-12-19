import { useEffect, useEffectEvent, useRef } from "react";

/** How often an open page asks whether anything changed. */
export const LIVE_REFRESH_MS = 3000;

/**
 * Calls `refresh` when `version` changes, not for the first one. Poll a small
 * version query with `refetchInterval: LIVE_REFRESH_MS`: TanStack Query pauses
 * it while the tab is hidden. The page's own queries are never polled, because
 * each read signs new screenshot URLs and a failed one replaces the page.
 */
export function useLiveRefresh(
  version: string | undefined,
  refresh: () => void,
) {
  const seen = useRef(version);
  const onChange = useEffectEvent(refresh);

  useEffect(() => {
    if (version === undefined) return;
    if (seen.current !== undefined && seen.current !== version) onChange();
    seen.current = version;
  }, [version]);
}
