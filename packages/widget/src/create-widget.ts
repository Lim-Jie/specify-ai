import type { FeedbackClient, WidgetConfig } from "@fasterfixes/core";

import { createInertWidget } from "./instance.js";
import type { Widget } from "./instance.js";
import { mountWidget } from "./mount.js";
import {
  readBrowserCapabilities,
  resolveNarratedRecordingOffer,
  takesPartInNarratedRecording,
} from "./narrated-eligibility.js";
import { validateDisplayOptions } from "./options.js";
import type { DisplayOptions } from "./options.js";
import type { LoadRecorder } from "./recorder/contract.js";
import { createToolbar } from "./toolbar.js";
import type { CreateToolbar } from "./toolbar.js";
import { shouldMount } from "./visibility.js";

export type CreateWidgetOptions = DisplayOptions & {
  client: FeedbackClient;
  reviewerToken: string;
  config: WidgetConfig;
  /**
   * Fetches the recorder file, once per page session. Without it there is no
   * Recording, automatic or narrated.
   */
  loadRecorder?: LoadRecorder;
  /** Draws other controls in the toolbar's place. */
  createToolbar?: CreateToolbar;
  /**
   * Whether the page goes dark and blurred around a Selection, and so does its
   * Screenshot. Asked at each Selection. Never by default.
   */
  isSelectionFocused?: () => boolean;
};

/**
 * @unstable Internal API. No semver guarantees. May change or be removed in
 * any release.
 *
 * Runs the Widget against an injected `client`, with the Reviewer token and
 * config already resolved. The public `init` resolves both, then calls this.
 */
export function createWidget(input: CreateWidgetOptions): Widget {
  const { client, reviewerToken, config, loadRecorder } = input;
  const result = validateDisplayOptions(input);
  if (
    !result.valid ||
    typeof document === "undefined" ||
    !shouldMount(reviewerToken, config)
  ) {
    return createInertWidget();
  }
  const part = {
    enabled: result.options.narratedRecording,
    client,
    browser: readBrowserCapabilities(window),
  };
  return mountWidget({
    options: result.options,
    client,
    reviewerToken,
    branding: config.branding,
    loadRecorder,
    narratedRecording: resolveNarratedRecordingOffer({ ...part, config }),
    narratedTakesPart: takesPartInNarratedRecording(part),
    createToolbar: input.createToolbar ?? createToolbar,
    isSelectionFocused: input.isSelectionFocused ?? (() => false),
  });
}
