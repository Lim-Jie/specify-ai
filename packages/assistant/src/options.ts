import type { CustomMetadata, WidgetPosition } from "@workspace/widget-core";

export type SpecifyOptions = {
  /** The Project public ID, `proj_...`. */
  projectId: string;
  /** Where the dashboard runs, such as `https://specify.example.com`. */
  apiOrigin: string;
  /** Where the button sits. Defaults to `bottom-right`. */
  position?: WidgetPosition;
  /** The accent colour, as any CSS colour. Defaults to `#2b7bb5`. */
  color?: string;
  /**
   * Sends the page's recent console messages and network requests with each
   * comment. Defaults to `true`.
   */
  captureDiagnostics?: boolean;
  /**
   * Sends a recording of the last minute on the page with each comment written
   * by hand. Defaults to `true`. At `false` the page is never recorded for it.
   * A recording a reviewer makes with their voice is `narratedRecording`.
   */
  captureRecording?: boolean;
  /**
   * Sends a screenshot with each comment written by hand. Defaults to `true`.
   * Those that the assistant writes have a picture either way.
   */
  captureScreenshot?: boolean;
  /**
   * Lets reviewers record the page with their voice where the assistant is
   * off. Defaults to `true`. At `false` it is never offered.
   */
  narratedRecording?: boolean;
  /**
   * Keys and values sent with each comment written by hand, such as the
   * signed-in user or the release. Your team sees them, reviewers never do.
   * Pass an object, or a function that is called at each comment so the values
   * stay current.
   * Values are strings, numbers, booleans or `null`: at most 50 keys, keys up
   * to 40 characters and values up to 500.
   */
  customMetadata?: CustomMetadata | (() => CustomMetadata);
};

export type Specify = {
  /** Unmounts the Widget and the assistant and leaves the conversation. */
  destroy: () => void;
};
