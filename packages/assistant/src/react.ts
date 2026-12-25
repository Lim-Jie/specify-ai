"use client";

import { useEffect, useRef } from "react";

import { init } from "./index.js";
import type { SpecifyOptions } from "./options.js";

/** Renders nothing itself: place it once, in the root layout. */
export function Specify({
  projectId,
  apiOrigin,
  position,
  color,
  captureDiagnostics,
  captureRecording,
  captureScreenshot,
  narratedRecording,
  customMetadata,
}: SpecifyOptions) {
  // Read at each comment, so an inline object or function, new at each render,
  // never starts Specify over.
  const latestMetadata = useRef(customMetadata);
  useEffect(() => {
    latestMetadata.current = customMetadata;
  });
  // Runs only in the browser, after hydration.
  useEffect(() => {
    const specify = init({
      projectId,
      apiOrigin,
      position,
      color,
      captureDiagnostics,
      captureRecording,
      captureScreenshot,
      narratedRecording,
      customMetadata() {
        const current = latestMetadata.current;
        return typeof current === "function" ? current() : (current ?? {});
      },
    });
    return () => specify.destroy();
  }, [
    projectId,
    apiOrigin,
    position,
    color,
    captureDiagnostics,
    captureRecording,
    captureScreenshot,
    narratedRecording,
  ]);
  return null;
}
