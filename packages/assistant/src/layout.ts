import type { WidgetPosition } from "@fasterfixes/core";

import { MENU_BUTTON, MENU_GAP } from "./menu-styles.js";

// The main button stands in the corner, and the panel above it.
const EDGE = 20;
const GAP = 8;
const PAST_BUTTON = EDGE + MENU_BUTTON + MENU_GAP;
export const PANEL_WIDTH = 360;
/** The box on the side of the panel that says who is at work. */
export const CREW_WIDTH = 57;
/** What the panel takes of the window's width, with the room around it. */
export const PANEL_COLUMN = EDGE + PANEL_WIDTH + CREW_WIDTH + 42;

type Placement = {
  panel: string;
  /** On the panel's side away from the window's edge. */
  crew: string;
  /** Further out still, what that box says about one of them. */
  crewRole: string;
  /** Beside the panel, on the edge away from the Spotlight. */
  popup: string;
  /** The same on the other edge, over the room the Spotlight would take. */
  popupFlipped: string;
  view: string;
};

/** The CSS declarations that place each part for one Widget position. */
export function placeParts(position: WidgetPosition): Placement {
  const side = position.includes("right") ? "right" : "left";
  const otherSide = side === "right" ? "left" : "right";
  const viewEdge = position.includes("top") ? "top" : "bottom";
  const view = `${otherSide}: ${EDGE}px; ${viewEdge}: ${EDGE}px;`;
  const popupEdge = viewEdge === "top" ? "bottom" : "top";
  const popupFlipped = `${popupEdge}: auto; ${viewEdge}: ${EDGE}px;`;
  const popupAt = (panelSide: number) =>
    `${side}: ${panelSide + PANEL_WIDTH + CREW_WIDTH + GAP * 2}px; ${popupEdge}: ${EDGE}px;`;
  // The panel's own line is between the two.
  const crew = `${side}: calc(100% + 1px); border-${side}: 0;`;
  const crewRole = `${side}: calc(100% + ${GAP}px);`;
  if (position.startsWith("middle")) {
    return {
      panel: `${side}: ${PAST_BUTTON}px; top: 50%; transform: translateY(-50%);`,
      crew,
      crewRole,
      popup: popupAt(PAST_BUTTON),
      popupFlipped,
      view,
    };
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return {
    panel: `${side}: ${EDGE}px; ${edge}: ${PAST_BUTTON}px;`,
    crew,
    crewRole,
    popup: popupAt(EDGE),
    popupFlipped,
    view,
  };
}
