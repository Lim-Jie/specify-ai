import type { WidgetPosition } from "@workspace/widget-core";
import { readScriptSwitches } from "@workspace/widget/internal";

import type { SpecifyOptions } from "./options.js";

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
    ...readScriptSwitches(script),
  };
}
