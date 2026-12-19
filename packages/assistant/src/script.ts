import { FasterFixesClient, resolveReviewerToken } from "@fasterfixes/core";
import type { WidgetPosition } from "@fasterfixes/core";
import { createWidget } from "@fasterfixes/widget/internal";
import type { CreateWidgetOptions } from "@fasterfixes/widget/internal";

import type { Specify, SpecifyOptions } from "./options.js";
import { createScriptLoader } from "./script-loader.js";
import { startSpecify, whenBodyReady } from "./start.js";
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

/**
 * The public `init` of the Widget reaches its recorder through an `import()`,
 * which a single-file script cannot split, so it would double this file.
 */
function startWidget(options: SpecifyOptions, loadRecorder: LoadRecorder) {
  const reviewerToken = resolveReviewerToken();
  const client = new FasterFixesClient({
    apiKey: options.projectId,
    apiOrigin: options.apiOrigin,
  });
  let destroyed = false;
  let widget: { destroy: () => void } | null = null;
  Promise.all([client.getConfig(), whenBodyReady()])
    .then(([config]) => {
      if (destroyed || !reviewerToken) return;
      widget = createWidget({
        ...options,
        client,
        reviewerToken,
        config,
        loadRecorder,
      });
    })
    .catch(() => {
      // Config fetch failed: the Widget stays unmounted, like its own `init`
    });
  return {
    destroy() {
      destroyed = true;
      widget?.destroy();
    },
  };
}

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
      startWidget: (options) =>
        startWidget(options, () => loadRecorder().catch(() => null)),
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
