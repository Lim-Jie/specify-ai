import { useSyncExternalStore } from "react";

// Tailwind's `lg`, so a component and its classes change at the same width.
const LARGE_SCREEN_QUERY = "(min-width: 64rem)";

function subscribe(onStoreChange: () => void) {
  const query = window.matchMedia(LARGE_SCREEN_QUERY);
  query.addEventListener("change", onStoreChange);
  return () => query.removeEventListener("change", onStoreChange);
}

/** For what `lg:` classes cannot do: showing other content on a wide screen. */
export function useIsLargeScreen() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(LARGE_SCREEN_QUERY).matches,
    () => true,
  );
}
