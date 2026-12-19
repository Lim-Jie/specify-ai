import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** This instance's own origin. Empty in the server render, which has none. */
export function useInstanceOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
}
