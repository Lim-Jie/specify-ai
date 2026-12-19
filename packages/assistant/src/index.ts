import { importRecorder } from "@fasterfixes/widget/internal";

import type { Specify, SpecifyOptions } from "./options.js";
import { startWidget } from "./start-widget.js";
import { startSpecify } from "./start.js";

export type { Specify, SpecifyOptions } from "./options.js";

/**
 * Adds the Faster Fixes Widget and the voice assistant to the page. Nothing
 * appears without a Reviewer token. Calling `init` again replaces the previous
 * instance.
 */
export function init(options: SpecifyOptions): Specify {
  return startSpecify(options, {
    startWidget: (resolved, controls) =>
      startWidget(resolved, controls, importRecorder),
    loadVoice: () => import("./voice/start-voice.js"),
  });
}
