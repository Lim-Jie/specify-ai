import {
  FasterFixesClient,
  isAccessRequested,
  readReviewerToken,
} from "@fasterfixes/core";

import { openAccess } from "./access.js";
import { createWidget } from "./create-widget.js";
import { createDeferredWidget, createInertWidget } from "./instance.js";
import type { Widget } from "./instance.js";
import { validateOptions } from "./options.js";
import type { WidgetOptions } from "./options.js";
import type { LoadRecorder } from "./recorder/contract.js";
import { whenBodyReady } from "./script-options.js";

let current: Widget | null = null;

function start(input: unknown, loadRecorder: LoadRecorder): Widget {
  const result = validateOptions(input);
  if (!result.valid) return createInertWidget();

  // The page may render on a server, where neither can be read.
  if (typeof window === "undefined") return createInertWidget();
  if (!readReviewerToken() && !isAccessRequested(window.location.href)) {
    return createInertWidget();
  }

  const { projectId, ...options } = result.options;
  const client = new FasterFixesClient({
    apiKey: projectId,
    apiOrigin: options.apiOrigin,
  });
  const deferred = createDeferredWidget(() => closeAccess());
  const closeAccess = openAccess(
    { client, color: options.color, labels: options.labels },
    (reviewerToken) => {
      // Fetched alongside the config for the automatic Recording; with it off,
      // only on "Start recording".
      if (options.captureRecording) void loadRecorder();

      // The script tag may run in the head, before `document.body` exists.
      Promise.all([client.getConfig(reviewerToken), whenBodyReady(document)])
        .then(([config]) => {
          // A later `init` or `destroy` may have landed while the request ran.
          if (deferred.destroyed) return;
          deferred.attach(
            createWidget({
              ...options,
              client,
              reviewerToken,
              config,
              loadRecorder,
            }),
          );
        })
        .catch(() => {
          // Config fetch failed, or this browser's access ended: the Widget stays
          // unmounted, like the React Embed
        });
    },
  );

  return deferred.widget;
}

/**
 * `init` with the way the recorder file is reached, which differs between the
 * script embed and a bundled import.
 */
export function startWidget(
  options: WidgetOptions,
  loadRecorder: LoadRecorder,
): Widget {
  current?.destroy();
  current = start(options, loadRecorder);
  return current;
}
