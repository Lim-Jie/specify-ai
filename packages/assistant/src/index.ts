import { importRecorder } from "@workspace/widget/internal";

import type { Specify, SpecifyOptions } from "./options.js";
import { createScriptLoader } from "./script-loader.js";
import { startWidget } from "./start-widget.js";
import { startSpecify } from "./start.js";
import type { VoiceModule } from "./start.js";
import { VOICE_GLOBAL } from "./voice/global-name.js";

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
    // From the dashboard, as the script tag loads it: the orb in it is used
    // under React Bits' licence, which does not allow shipping it on npm.
    loadVoice: createScriptLoader<VoiceModule>(
      `${options.apiOrigin.replace(/\/$/, "")}/specify-voice.js`,
      "",
      VOICE_GLOBAL,
    ),
  });
}
