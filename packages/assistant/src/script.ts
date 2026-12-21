import type { WidgetPosition } from "@fasterfixes/core";
import type { CreateWidgetOptions } from "@fasterfixes/widget/internal";

import type { Specify } from "./options.js";
import { createScriptLoader } from "./script-loader.js";
import { startWidget } from "./start-widget.js";
import { startSpecify } from "./start.js";
import type { VoiceModule } from "./start.js";
import { VOICE_GLOBAL } from "./voice/global-name.js";

type LoadRecorder = NonNullable<CreateWidgetOptions["loadRecorder"]>;
type Recorder = NonNullable<Awaited<ReturnType<LoadRecorder>>>;

/** Where the Faster Fixes recorder file puts its module. */
const RECORDER_GLOBAL = "FasterFixesRecorder";

// Read during evaluation: `currentScript` is null once the script has run.
const script =
  document.currentScript instanceof HTMLScriptElement
    ? document.currentScript
    : document.querySelector<HTMLScriptElement>(
        'script[data-project-id][src*="/specify"]',
      );

function start(source: HTMLScriptElement) {
  const { origin } = new URL(source.src);
  const attribute = (name: string) => source.getAttribute(name) ?? undefined;
  const loadRecorder = createScriptLoader<Recorder>(
    `${origin}/specify-recorder.js`,
    source.nonce ?? "",
    RECORDER_GLOBAL,
  );
  return startSpecify(
    {
      projectId: attribute("data-project-id") ?? "",
      apiOrigin: attribute("data-api-origin") ?? origin,
      // Untyped markup may hold anything; an unknown position falls back.
      position: attribute("data-position") as WidgetPosition | undefined,
      color: attribute("data-color"),
    },
    {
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
    },
  );
}

// A tag included twice must not leave two buttons on the page.
const page = window as Window & { Specify?: Specify };
page.Specify?.destroy();
if (script) page.Specify = start(script);
