import type { WidgetPosition } from "@fasterfixes/core";

export const MENU_BUTTON = 56;
export const MENU_GAP = 12;

function placeDialog(position: WidgetPosition) {
  const side = position.includes("right") ? "right" : "left";
  if (position.startsWith("middle")) {
    return `${side}: calc(100% + ${MENU_GAP}px); top: 50%; translate: 0 -50%;`;
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return `${side}: 0; ${edge}: calc(100% + ${MENU_GAP}px);`;
}

/** Added to the Widget's own rules, and drawn from its variables. */
export const menuCss = (position: WidgetPosition) => `
  .specify { position: relative; font: 14px/20px var(--ff-font-family); }
  .specify button { all: initial; box-sizing: border-box; font: inherit; color: inherit; cursor: pointer; }

  .specify .main {
    display: grid;
    place-items: center;
    width: ${MENU_BUTTON}px;
    height: ${MENU_BUTTON}px;
    border: 1px solid transparent;
    border-radius: var(--ff-radius);
    background: var(--ff-accent);
    color: #fff;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
    transition: filter 0.15s ease;
  }
  .specify .main:hover { filter: brightness(1.12); }
  .specify .main:focus-visible { filter: brightness(0.8); }
  /* The ball of a conversation that goes on behind the closed panel. */
  .specify .main[data-live] { border-color: var(--line); background: var(--ff-background); }
  .main > * { grid-area: 1 / 1; display: block; }
  .main-slot { width: 34px; height: 34px; }
  .main-slot .orb, .main-slot canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }

  .menu {
    position: absolute;
    ${placeDialog(position)}
    width: 288px;
    border: 1px solid var(--line);
    border-radius: var(--ff-radius);
    background: var(--ff-background);
    color: var(--ff-foreground);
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
    border-radius: var(--ff-radius);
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
  .specify .back:hover, .specify .back:focus-visible { background: var(--fill); color: var(--ff-foreground); }
  .setting { display: flex; align-items: center; gap: 16px; min-height: 60px; padding: 10px 14px; }
  .setting + .setting { border-top: 1px solid var(--line); }
  .setting-name { flex: 1; font-size: 13px; font-weight: 500; line-height: 18px; }
  .setting-hint { display: block; color: var(--muted); font-size: 12px; font-weight: 400; line-height: 16px; }

  .choice { display: flex; border: 1px solid var(--line); }
  .specify .choice button { padding: 5px 10px; color: var(--muted); font-size: 13px; line-height: 18px; }
  .specify .choice button:hover, .specify .choice button:focus-visible { color: var(--ff-foreground); background: var(--fill); }
  .specify .choice button[aria-checked="true"] { background: var(--ff-foreground); color: var(--ff-background); }

  .specify .switch { position: relative; flex: none; width: 38px; height: 22px; border: 1px solid var(--line-strong); background: transparent; transition: background-color 0.15s ease; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; background: var(--line-strong); transition: transform 0.15s ease, background-color 0.15s ease; }
  .specify .switch:hover, .specify .switch:focus-visible { border-color: var(--ff-foreground); }
  .specify .switch[aria-checked="true"] { border-color: var(--ff-foreground); background: var(--ff-foreground); }
  .switch[aria-checked="true"]::after { transform: translateX(16px); background: var(--ff-background); }

  .specify .plain { padding: 5px 12px; border: 1px solid var(--line); font-size: 13px; line-height: 18px; }
  .specify .plain:hover, .specify .plain:focus-visible { border-color: var(--line-strong); background: var(--fill); }

  @media (prefers-reduced-motion: reduce) {
    .menu { animation: none; }
    .switch, .switch::after { transition: none; }
  }
`;
