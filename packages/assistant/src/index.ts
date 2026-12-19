import { init as startWidget } from "@fasterfixes/widget";

import type { Specify, SpecifyOptions } from "./options.js";
import { startSpecify } from "./start.js";

export type { Specify, SpecifyOptions } from "./options.js";

/**
 * Adds the Faster Fixes Widget and the voice assistant to the page. Nothing
 * appears without a Reviewer token. Calling `init` again replaces the previous
 * instance.
 */
export function init(options: SpecifyOptions): Specify {
  return startSpecify(options, {
    startWidget,
    loadVoice: () => import("./voice/start-voice.js"),
  });
}
