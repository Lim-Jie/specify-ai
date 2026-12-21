import type { WidgetPosition } from "@workspace/widget-core";

export const MENU_BUTTON = 56;
export const MENU_GAP = 12;
/** The button of the Spectator view, and the most it takes with its words. */
const SPECTATE_HEIGHT = 40;
const SPECTATE_GAP = 8;
export const SPECTATE_WIDTH = 168;

function placeDialog(position: WidgetPosition) {
  const side = position.includes("right") ? "right" : "left";
  if (position.startsWith("middle")) {
    return `${side}: calc(100% + ${MENU_GAP}px); top: 50%; translate: 0 -50%;`;
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return `${side}: 0; ${edge}: calc(100% + ${MENU_GAP}px);`;
}

/** Beside the main button, and under it where the menu and panel are beside it. */
function placeSpectate(position: WidgetPosition) {
  const side = position.includes("right") ? "right" : "left";
  return position.startsWith("middle")
    ? `${side}: 0; top: calc(100% + ${SPECTATE_GAP}px);`
    : `${side}: calc(100% + ${SPECTATE_GAP}px); top: ${(MENU_BUTTON - SPECTATE_HEIGHT) / 2}px;`;
}

/**
 * Under a button halfway up, the words would cover what opens beside it. They
 * show when it is pointed at.
 */
function nameSpectate(position: WidgetPosition) {
  if (!position.startsWith("middle")) return "";
  const named = ".specify .spectate:not(:hover, :focus-visible)";
  return `${named} { justify-content: center; width: ${MENU_BUTTON}px; padding: 0; }
  ${named} span { position: absolute; opacity: 0; }`;
}

/** Added to the Widget's own rules, and drawn from its variables. */
export const menuCss = (position: WidgetPosition) => `
  .specify { position: relative; font: 14px/20px var(--specify-font-family); }
  .specify button { all: initial; box-sizing: border-box; font: inherit; color: inherit; cursor: pointer; }

  .specify .main {
    display: grid;
    place-items: center;
    width: ${MENU_BUTTON}px;
    height: ${MENU_BUTTON}px;
    border: 1px solid transparent;
    border-radius: var(--specify-radius);
    background: var(--specify-accent);
    color: var(--specify-on-accent);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
    transition: filter 0.15s ease;
  }
  .specify .main:hover { filter: brightness(0.94); }
  .specify .main:focus-visible { filter: brightness(0.84); }
  /* The ball of a conversation that goes on behind the closed panel. */
  .specify .main[data-live] { border-color: var(--line); background: var(--specify-background); }
  .main > * { grid-area: 1 / 1; display: block; }
  .main-slot { width: 34px; height: 34px; }
  .main-slot .ball, .main-slot canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }

  .specify .spectate {
    position: absolute;
    ${placeSpectate(position)}
    display: flex;
    align-items: center;
    gap: 8px;
    height: ${SPECTATE_HEIGHT}px;
    padding: 0 14px 0 12px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    background: var(--specify-background);
    color: var(--specify-foreground);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    white-space: nowrap;
  }
  .specify .spectate[hidden] { display: none; }
  .specify .spectate:hover, .specify .spectate:focus-visible { border-color: var(--line-strong); }
  .specify .spectate[data-state="on"], .specify .spectate[data-state="away"] { border-color: transparent; background: var(--specify-accent); color: var(--specify-on-accent); }
  .specify .spectate[data-state="on"]:hover, .specify .spectate[data-state="away"]:hover { filter: brightness(0.94); }
  .specify .spectate[data-state="on"]:focus-visible, .specify .spectate[data-state="away"]:focus-visible { filter: brightness(0.84); }
  .specify .spectate[aria-busy="true"] { cursor: progress; }
  .spectate svg { display: block; flex: none; }
  ${nameSpectate(position)}

  .menu {
    position: absolute;
    ${placeDialog(position)}
    width: 288px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    background: var(--specify-background);
    color: var(--specify-foreground);
    box-shadow: var(--shadow);
    animation: menu-in 0.16s ease-out;
  }
  @keyframes menu-in { from { opacity: 0; transform: translateY(6px); } }

  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 12px; }
  .specify .tile {
    position: relative;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 12px;
    aspect-ratio: 1;
    padding: 8px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    font-size: 13px;
    font-weight: 500;
    line-height: 18px;
    text-align: center;
    transition: border-color 0.12s ease, background-color 0.12s ease;
  }
  .specify .tile:hover, .specify .tile:focus-visible { border-color: var(--line-strong); background: var(--fill); }
  .specify .tile[aria-busy="true"] { opacity: 0.55; cursor: progress; }
  .tile svg { display: block; }
  .tile[data-live]::after {
    content: "";
    position: absolute;
    top: 10px;
    right: 10px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #2b6ff5;
  }
  .menu-error { margin: 0; padding: 0 14px 12px; color: var(--muted); font-size: 13px; line-height: 18px; }

  .settings-head { display: flex; align-items: center; gap: 4px; padding: 6px 12px 6px 6px; border-bottom: 1px solid var(--line); font-weight: 600; }
  .specify .back { display: flex; padding: 9px; color: var(--muted); }
  .specify .back:hover, .specify .back:focus-visible { background: var(--fill); color: var(--specify-foreground); }
  .setting { display: flex; align-items: center; gap: 16px; min-height: 60px; padding: 10px 14px; }
  .setting + .setting { border-top: 1px solid var(--line); }
  .setting-name { flex: 1; font-size: 13px; font-weight: 500; line-height: 18px; }
  .setting-hint { display: block; color: var(--muted); font-size: 12px; font-weight: 400; line-height: 16px; }

  .choice { display: flex; border: 1px solid var(--line); }
  .specify .choice button { padding: 5px 10px; color: var(--muted); font-size: 13px; line-height: 18px; }
  .specify .choice button:hover, .specify .choice button:focus-visible { color: var(--specify-foreground); background: var(--fill); }
  .specify .choice button[aria-checked="true"] { background: var(--specify-accent); color: var(--specify-on-accent); }

  .specify .switch { position: relative; flex: none; width: 38px; height: 22px; border: 1px solid var(--line-strong); background: transparent; transition: background-color 0.15s ease; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; background: var(--line-strong); transition: transform 0.15s ease, background-color 0.15s ease; }
  .specify .switch:hover, .specify .switch:focus-visible { border-color: var(--specify-foreground); }
  .specify .switch[aria-checked="true"] { background: var(--specify-accent); }
  .switch[aria-checked="true"]::after { transform: translateX(16px); background: var(--specify-on-accent); }

  .specify .plain { padding: 5px 12px; border: 1px solid var(--line); font-size: 13px; line-height: 18px; }
  .specify .plain:hover, .specify .plain:focus-visible { border-color: var(--line-strong); background: var(--fill); }

  @media (prefers-reduced-motion: reduce) {
    .menu { animation: none; }
    .switch, .switch::after { transition: none; }
  }
`;
