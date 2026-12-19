"use client";

import { useEffect } from "react";

import { init } from "./index.js";
import type { SpecifyOptions } from "./options.js";

/** Renders nothing itself: place it once, in the root layout. */
export function Specify({
  projectId,
  apiOrigin,
  position,
  color,
}: SpecifyOptions) {
  // Runs only in the browser, after hydration.
  useEffect(() => {
    const specify = init({ projectId, apiOrigin, position, color });
    return () => specify.destroy();
  }, [projectId, apiOrigin, position, color]);
  return null;
}
