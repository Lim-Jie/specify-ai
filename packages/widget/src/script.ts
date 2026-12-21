import { startWidget } from "./init.js";
import type { Widget } from "./instance.js";
import {
  createScriptRecorderLoader,
  recorderFileUrl,
} from "./recorder/script-loader.js";
import { findOwnScript, readScriptOptions } from "./script-options.js";

type SpecifyGlobal = {
  init: (options: unknown) => Widget;
  instance?: Widget;
};

const host = window as Window & { Specify?: SpecifyGlobal };
const previous = host.Specify;

// Read during evaluation: `currentScript` is null once the script has run.
const script = findOwnScript(document);
const loadRecorder = createScriptRecorderLoader(
  document,
  recorderFileUrl(
    (script instanceof HTMLScriptElement && script.src) || document.baseURI,
  ),
  (script instanceof HTMLScriptElement ? script.nonce : undefined) ?? "",
);

const global: SpecifyGlobal = {
  init(options) {
    // A second copy of the script has its own `init`, so tear down any
    // instance on the global, not only this copy's.
    global.instance?.destroy();
    previous?.instance?.destroy();
    // Untyped script code may pass anything; `init` validates it.
    global.instance = startWidget(
      options as Parameters<typeof startWidget>[0],
      loadRecorder,
    );
    return global.instance;
  },
};
host.Specify = global;

const options = script ? readScriptOptions(script) : null;
if (options) global.init(options);
