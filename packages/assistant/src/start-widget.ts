import { FasterFixesClient } from "@fasterfixes/core";
import { createWidget } from "@fasterfixes/widget/internal";
import type {
  CreateWidgetOptions,
  HostedWidget,
} from "@fasterfixes/widget/internal";

import type { SpecifyOptions } from "./options.js";
import { whenBodyReady } from "./start.js";
import type { WidgetControls } from "./start.js";

type LoadRecorder = NonNullable<CreateWidgetOptions["loadRecorder"]>;

/**
 * Runs the Widget under our own controls, which its public `init` has no way
 * to take. The recorder file is reached in another way by each build.
 */
export function startWidget(
  options: SpecifyOptions,
  reviewerToken: string,
  controls: WidgetControls,
  loadRecorder: LoadRecorder,
) {
  const client = new FasterFixesClient({
    apiKey: options.projectId,
    apiOrigin: options.apiOrigin,
  });
  let destroyed = false;
  let widget: HostedWidget | null = null;
  Promise.all([client.getConfig(reviewerToken), whenBodyReady()])
    .then(([config]) => {
      if (destroyed) return;
      widget = createWidget({
        ...options,
        ...controls,
        client,
        reviewerToken,
        config,
        loadRecorder,
      });
    })
    .catch(() => {
      // Config fetch failed, or this browser's access ended: the Widget stays
      // unmounted, like its own `init`
    });
  return {
    get current() {
      return widget;
    },
    destroy() {
      destroyed = true;
      widget?.destroy();
    },
  };
}
