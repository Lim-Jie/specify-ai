/**
 * @unstable Internal API. No semver guarantees. May change or be removed in
 * any release. Runs the Widget against a custom `FeedbackClient`, for
 * example a localStorage backend for a demo or end-to-end tests.
 */
export { createWidget } from "./create-widget.js";
export type { CreateWidgetOptions } from "./create-widget.js";
export type { Widget } from "./instance.js";
export { importRecorder } from "./recorder/import-loader.js";
export { COMPARE_CARD_CSS, createCompareCard } from "./compare-card.js";
export { createIcon } from "./icons.js";
export { CONTRAST_FILTER } from "./corners.js";
export { focusPicture } from "./focus-picture.js";
export { createPictureViewer, PICTURE_VIEWER_CSS } from "./picture-viewer.js";
export type { PictureViewer, ViewerPicture } from "./picture-viewer.js";
export type {
  CreateToolbar,
  Theme,
  Toolbar,
  ToolbarActions,
} from "./toolbar.js";

export type { FeedbackClient } from "@fasterfixes/core";
