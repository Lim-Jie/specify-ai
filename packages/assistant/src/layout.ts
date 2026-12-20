import type { WidgetPosition } from "@fasterfixes/core";

import { MENU_BUTTON, MENU_GAP } from "./menu-styles.js";

// The main button stands in the corner, and the panel above it.
const EDGE = 20;
const GAP = 8;
const PAST_BUTTON = EDGE + MENU_BUTTON + MENU_GAP;
export const PANEL_WIDTH = 360;
/** The box on the side of the panel that says who is at work. */
export const CREW_WIDTH = 57;
/** The line over the Spectator view that says what it is. */
export const SPECTATOR_BAR = 36;
export const SPECTATE_HEIGHT = 40;
/** The change that waits for a yes, over the panel. */
export const CHANGE_ROW = 72;

type Placement = {
  /** The column with the panel and the change that waits over it. */
  dock: string;
  /** On the panel's side away from the window's edge. */
  crew: string;
  /** Further out still, what that box says about one of them. */
  crewRole: string;
  /** Beside the main button, where nothing of the column is. */
  spectate: string;
  /** Keeps what the Spectator view's bar says clear of the main button. */
  bar: string;
};

/** The CSS declarations that place each part for one Widget position. */
export function placeParts(position: WidgetPosition): Placement {
  const side = position.includes("right") ? "right" : "left";
  // The panel's own line is between the two.
  const crew = `${side}: calc(100% + 1px); border-${side}: 0;`;
  const crewRole = `${side}: calc(100% + ${GAP}px);`;
  if (position.startsWith("middle")) {
    return {
      dock: `${side}: ${PAST_BUTTON}px; top: 50%; transform: translateY(-50%);`,
      crew,
      crewRole,
      spectate: `${side}: ${EDGE}px; top: calc(50% + ${MENU_BUTTON / 2 + GAP}px);`,
      bar: "",
    };
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return {
    dock: `${side}: ${EDGE}px; ${edge}: ${PAST_BUTTON}px;`,
    crew,
    crewRole,
    spectate: `${side}: ${EDGE + MENU_BUTTON + GAP}px; ${edge}: ${EDGE + (MENU_BUTTON - SPECTATE_HEIGHT) / 2}px;`,
    bar: edge === "top" ? `padding-${side}: ${PAST_BUTTON}px;` : "",
  };
}
