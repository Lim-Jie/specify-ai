import type { WidgetPosition } from "@workspace/widget-core";

export type SpecifyOptions = {
  /** The Project public ID, `proj_...`. */
  projectId: string;
  /** Where the dashboard runs, such as `https://specify.example.com`. */
  apiOrigin: string;
  /** Where the button sits. Defaults to `bottom-right`. */
  position?: WidgetPosition;
  /** The accent colour, as any CSS colour. Defaults to `#2b7bb5`. */
  color?: string;
};

export type Specify = {
  /** Unmounts the Widget and the assistant and leaves the conversation. */
  destroy: () => void;
};
