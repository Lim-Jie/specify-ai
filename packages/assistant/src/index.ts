import { importRecorder } from "@fasterfixes/widget/internal";

import type { Specify, SpecifyOptions } from "./options.js";
import { startWidget } from "./start-widget.js";
import { startSpecify } from "./start.js";

export type { Specify, SpecifyOptions } from "./options.js";

/**
 * Adds click-to-comment and the voice assistant to the page. Nothing appears
 * until somebody opens the page with `?specify` and types their PIN.
 * Calling `init` again replaces the previous instance.
 */
export function init(options: SpecifyOptions): Specify {
  return startSpecify(options, {
    startWidget: (resolved, reviewerToken, controls) =>
      startWidget(resolved, reviewerToken, controls, importRecorder),
    loadVoice: () => import("./voice/assistant.js"),
  });
}
