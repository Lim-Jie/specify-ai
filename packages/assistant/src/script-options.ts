import type { WidgetPosition } from "@workspace/widget-core";

import type { SpecifyOptions } from "./options.js";

/** On unless it reads `false`, as on the Widget's own script tag. */
function readSwitch(script: HTMLScriptElement, name: string) {
  const value = script.getAttribute(name);
  return value === null ? undefined : value.trim() !== "false";
}

/**
 * The options written on the script tag. Without `data-api-origin`, the
 * dashboard is where the file was loaded from.
 */
export function readScriptOptions(script: HTMLScriptElement): SpecifyOptions {
  const attribute = (name: string) => script.getAttribute(name) ?? undefined;
  return {
    projectId: attribute("data-project-id") ?? "",
    apiOrigin: attribute("data-api-origin") ?? new URL(script.src).origin,
    // Untyped markup may hold anything; an unknown position falls back.
    position: attribute("data-position") as WidgetPosition | undefined,
    color: attribute("data-color"),
    captureDiagnostics: readSwitch(script, "data-capture-diagnostics"),
    captureRecording: readSwitch(script, "data-capture-recording"),
    captureScreenshot: readSwitch(script, "data-capture-screenshot"),
    narratedRecording: readSwitch(script, "data-narrated-recording"),
  };
}
