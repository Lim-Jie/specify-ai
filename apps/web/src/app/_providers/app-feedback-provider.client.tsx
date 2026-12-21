"use client";

import { FeedbackProvider } from "@workspace/widget-react";
import type { ReactNode } from "react";

type AppFeedbackProviderProps = {
  children: ReactNode;
};

// Read at each submission, so a theme switched after init is the one reported.
// The end-to-end suite flips the `dark` class to prove the value is fresh.
function readCustomMetadata() {
  return {
    app: "web",
    colorScheme: document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  };
}

export function AppFeedbackProvider({ children }: AppFeedbackProviderProps) {
  const projectId = process.env.NEXT_PUBLIC_SPECIFY_API_KEY;
  const apiOrigin = process.env.NEXT_PUBLIC_SPECIFY_API_ORIGIN;
  // The widget logs an error on every page without either.
  if (!projectId || !apiOrigin) return children;

  return (
    <FeedbackProvider
      projectId={projectId}
      apiOrigin={apiOrigin}
      position="bottom-right"
      captureDiagnostics={true}
      customMetadata={readCustomMetadata}
    >
      {children}
    </FeedbackProvider>
  );
}
