import type { CreateWidgetOptions } from "@workspace/widget/internal";

import type { Specify } from "./options.js";
import { createScriptLoader } from "./script-loader.js";
import { readScriptOptions } from "./script-options.js";
import { startWidget } from "./start-widget.js";
import { startSpecify } from "./start.js";
import type { VoiceModule } from "./start.js";
import { VOICE_GLOBAL } from "./voice/global-name.js";

type LoadRecorder = NonNullable<CreateWidgetOptions["loadRecorder"]>;
type Recorder = NonNullable<Awaited<ReturnType<LoadRecorder>>>;

/** Where the Specify recorder file puts its module. */
const RECORDER_GLOBAL = "SpecifyRecorder";

// Read during evaluation: `currentScript` is null once the script has run.
const script =
  document.currentScript instanceof HTMLScriptElement
    ? document.currentScript
    : document.querySelector<HTMLScriptElement>(
        'script[data-project-id][src*="/specify"]',
      );

function start(source: HTMLScriptElement) {
  const { origin } = new URL(source.src);
  const loadRecorder = createScriptLoader<Recorder>(
    `${origin}/specify-recorder.js`,
    source.nonce ?? "",
    RECORDER_GLOBAL,
  );
  return startSpecify(readScriptOptions(source), {
    // Without the recorder file there is no Recording, and all else works.
    startWidget: (options, reviewerToken, controls) =>
      startWidget(options, reviewerToken, controls, () =>
        loadRecorder().catch(() => null),
      ),
    loadVoice: createScriptLoader<VoiceModule>(
      `${origin}/specify-voice.js`,
      source.nonce ?? "",
      VOICE_GLOBAL,
    ),
  });
}

// A tag included twice must not leave two buttons on the page.
const page = window as Window & { Specify?: Specify };
page.Specify?.destroy();
if (script) page.Specify = start(script);
