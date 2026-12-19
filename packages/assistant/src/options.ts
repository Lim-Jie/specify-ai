import type { WidgetPosition } from "@fasterfixes/core";

export type SpecifyOptions = {
  /** The Project public ID, `proj_...`. */
  projectId: string;
  /** Where the dashboard runs, such as `https://specify.example.com`. */
  apiOrigin: string;
  position?: WidgetPosition;
  color?: string;
};

export type Specify = {
  /** Unmounts the Widget and the assistant and leaves the conversation. */
  destroy: () => void;
};
