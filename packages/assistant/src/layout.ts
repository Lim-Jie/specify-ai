import type { WidgetPosition } from "@workspace/widget-core";

import { BUTTONS_WIDTH, MENU_BUTTON, MENU_GAP } from "./menu-styles.js";

// The menu keeps the corner, and the panel stands beside it.
const EDGE = 20;
const PAST_BUTTON = EDGE + MENU_BUTTON + MENU_GAP;
/** `specify-ai` 0.1 has one larger button, and another one beside it. */
const PAST_OLD_BUTTON = 88;
const OLD_BUTTONS_WIDTH = 236;
const PHONE_EDGE = 12;
const PANEL_WIDTH = 372;
/** The line over the Spectator view that says what it is. */
export const SPECTATOR_BAR = 40;
/** What a change that waits for an answer adds to the panel. */
export const CHANGE_CARD = 124;

type Placement = {
  /** The panel. */
  dock: string;
  /** The same on a phone, over what `dock` says. */
  phoneDock: string;
  /** Keeps what the Spectator view's bar says clear of the buttons over it. */
  bar: string;
};

/**
 * The CSS declarations that place each part for one Widget position. The site
 * may have an older `specify-ai` than the dashboard, which serves the panel.
 */
export function placeParts(
  position: WidgetPosition,
  hasOldButtons = false,
): Placement {
  const side = position.includes("right") ? "right" : "left";
  const other = side === "right" ? "left" : "right";
  const past = hasOldButtons ? PAST_OLD_BUTTON : PAST_BUTTON;
  const wide = `width: ${PANEL_WIDTH}px;`;
  const acrossPhone = `${side}: ${PHONE_EDGE}px; ${other}: ${PHONE_EDGE}px; width: auto;`;
  if (position.startsWith("middle")) {
    return {
      dock: `${side}: ${past}px; top: 50%; transform: translateY(-50%); ${wide}`,
      phoneDock: `width: calc(100vw - ${past + PHONE_EDGE}px);`,
      bar: "",
    };
  }
  if (position.startsWith("top")) {
    // Under the button: beside it, the panel would cover the bar's own.
    const buttons = hasOldButtons ? OLD_BUTTONS_WIDTH : BUTTONS_WIDTH;
    return {
      dock: `${side}: ${EDGE}px; top: ${past}px; ${wide}`,
      phoneDock: acrossPhone,
      bar: `padding-${side}: ${EDGE + buttons}px;`,
    };
  }
  return hasOldButtons
    ? {
        dock: `${side}: ${EDGE}px; bottom: ${past}px; ${wide}`,
        phoneDock: acrossPhone,
        bar: "",
      }
    : {
        dock: `${side}: ${past}px; bottom: ${EDGE}px; ${wide}`,
        phoneDock: `${other}: ${PHONE_EDGE}px; width: auto;`,
        bar: "",
      };
}
