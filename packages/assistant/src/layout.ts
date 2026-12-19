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

type Placement = {
  panel: string;
  /** On the panel's side away from the window's edge. */
  crew: string;
  /** Further out still, what that box says about one of them. */
  crewRole: string;
  /** Beside the panel, at the far end of the window's side. */
  popup: string;
  /** The same at the near end. */
  popupFlipped: string;
  /** Beside the main button, where nothing of the panel is. */
  spectate: string;
};

/** The CSS declarations that place each part for one Widget position. */
export function placeParts(position: WidgetPosition): Placement {
  const side = position.includes("right") ? "right" : "left";
  const nearEdge = position.includes("top") ? "top" : "bottom";
  const farEdge = nearEdge === "top" ? "bottom" : "top";
  // The top of the window moves down while the Spectator view has its bar there.
  const at = (edge: "top" | "bottom") =>
    `${edge}: ${edge === "top" ? `calc(${EDGE}px + var(--bar, 0px))` : `${EDGE}px`};`;
  const popupFlipped = `${farEdge}: auto; ${at(nearEdge)}`;
  const popupAt = (panelSide: number) =>
    `${side}: ${panelSide + PANEL_WIDTH + CREW_WIDTH + GAP * 2}px; ${at(farEdge)}`;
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
      spectate: `${side}: ${EDGE}px; top: calc(50% + ${MENU_BUTTON / 2 + GAP}px);`,
    };
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return {
    panel: `${side}: ${EDGE}px; ${edge}: ${PAST_BUTTON}px;`,
    crew,
    crewRole,
    popup: popupAt(EDGE),
    popupFlipped,
    spectate: `${side}: ${EDGE + MENU_BUTTON + GAP}px; ${edge}: ${EDGE + (MENU_BUTTON - SPECTATE_HEIGHT) / 2}px;`,
  };
}
