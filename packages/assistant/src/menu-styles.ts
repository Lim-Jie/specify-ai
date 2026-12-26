import type { WidgetPosition } from "@workspace/widget-core";

export const MENU_BUTTON = 48;
export const MENU_GAP = 8;
/** The ground of all that belongs to the assistant. */
export const ASSISTANT_INK = "#161616";
/** On a dark page it stands out a little less from black. */
export const ASSISTANT_INK_DARK = "#1f1f1f";
/** The most the two buttons take side by side, with their longest words. */
export const BUTTONS_WIDTH = 206;

function placeDialog(position: WidgetPosition) {
  const side = position.includes("right") ? "right" : "left";
  if (position.startsWith("middle")) {
    return `${side}: calc(100% + ${MENU_GAP}px); top: 50%; translate: 0 -50%; transform-origin: ${side} center;`;
  }
  const edge = position.startsWith("top") ? "top" : "bottom";
  return `${side}: 0; ${edge}: calc(100% + ${MENU_GAP}px); transform-origin: ${side} ${edge};`;
}

/**
 * Halfway up, the words would cover the page and what opens beside them. The
 * buttons stand over each other as icons, and are named for a screen reader.
 */
function stackButtons(position: WidgetPosition) {
  if (!position.startsWith("middle")) return "";
  return `
  .buttons { flex-direction: column; }
  .specify .launch { justify-content: center; width: ${MENU_BUTTON}px; padding: 0; }
  .launch-text { position: absolute; opacity: 0; pointer-events: none; }`;
}

/** Added to the Widget's own rules, and drawn from its variables. */
export const menuCss = (position: WidgetPosition) => `
  .specify { --lift: #e9e9ec; position: relative; font: 14px/20px var(--specify-font-family); }
  :host { --specify-radius: 10px; }
  :host([data-theme="dark"]) .specify { --lift: #29292d; }
  .specify button { all: initial; box-sizing: border-box; font: inherit; color: inherit; cursor: pointer; }

  /* The menu keeps the corner, whatever stands beside it. */
  .buttons { display: flex; flex-direction: ${position.includes("left") ? "row-reverse" : "row"}; justify-content: flex-end; gap: ${MENU_GAP}px; }
  .specify .launch {
    display: flex;
    align-items: center;
    gap: 9px;
    height: ${MENU_BUTTON}px;
    padding: 0 18px 0 14px;
    border: 1px solid transparent;
    border-radius: ${MENU_BUTTON / 2}px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08), 0 6px 20px rgba(0, 0, 0, 0.16);
    font-weight: 600;
    white-space: nowrap;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .specify .launch.main { border-color: var(--line); background: var(--specify-background); color: var(--specify-foreground); }
  .specify .launch.main:hover, .specify .launch.main:focus-visible { border-color: var(--line-strong); }
  /* The assistant has colours of its own, the same in both themes. */
  .specify .launch.speak { padding-left: 10px; background: ${ASSISTANT_INK}; color: #f5f5f5; }
  .specify .launch.speak:hover, .specify .launch.speak:focus-visible { background: #2a2a2a; }
  :host([data-theme="dark"]) .specify .launch.speak { border-color: #3a3a3a; background: ${ASSISTANT_INK_DARK}; }
  :host([data-theme="dark"]) .specify .launch.speak:hover, :host([data-theme="dark"]) .specify .launch.speak:focus-visible { background: #303030; }
  .specify .launch[data-compact] { justify-content: center; width: ${MENU_BUTTON}px; padding: 0; }
  .launch[data-compact] .launch-text { position: absolute; opacity: 0; pointer-events: none; }
  .specify .launch[aria-busy="true"] { cursor: progress; }
  .specify .launch[aria-busy="true"] .launch-text { opacity: 0.7; }
  .launch svg { display: block; flex: none; }
  .main-slot { flex: none; width: 28px; height: 28px; overflow: hidden; border-radius: 50%; }
  .main-slot:empty { display: none; }
  .main-slot .ball, .main-slot canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }
  /* The picture of the assistant's ball, which only the second file can draw. */
  .still-ball { border-radius: 50%; background: radial-gradient(90% 62% at 50% 104%, #0b38a8 45%, #0b38a800), linear-gradient(#a4c8f4 12%, #4a8ae2 50%); }
  .still-ball .fold { fill: #1a37b0; }
  .still-ball .glint { fill: #36c2e8; }

  .art { display: block; flex: none; fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
  .art-line, .art-card { stroke: currentColor; }
  .art-tone { fill: var(--specify-accent); }
  .art-card { fill: var(--specify-background); }
  .art-cut { stroke: var(--specify-on-accent); }
  ${stackButtons(position)}

  .menu {
    position: absolute;
    ${placeDialog(position)}
    width: min(264px, calc(100vw - 40px));
    padding: 6px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--specify-background);
    color: var(--specify-foreground);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05), 0 14px 40px rgba(0, 0, 0, 0.18);
    animation: menu-in 0.24s cubic-bezier(0.2, 0.9, 0.25, 1);
  }
  @keyframes menu-in { from { opacity: 0; transform: translateY(8px) scale(0.94); } }

  .specify .item {
    display: flex;
    align-items: center;
    gap: 13px;
    width: 100%;
    min-height: 46px;
    padding: 0 12px;
    border-radius: 12px;
    font-weight: 500;
    transition: background-color 0.12s ease;
  }
  .specify .item:hover:not(:disabled), .specify .item:focus-visible { background: var(--fill); }
  .specify .item:disabled { opacity: 0.5; cursor: default; }
  .item-text { flex: 1; }
  .item-value { color: var(--muted); font-size: 13px; font-weight: 400; font-variant-numeric: tabular-nums; }
  .menu-error { margin: 0; padding: 8px 12px 6px; color: var(--muted); font-size: 13px; line-height: 18px; }

  .settings-head { display: flex; align-items: center; gap: 4px; min-height: 48px; padding: 2px 12px 6px 4px; font-weight: 600; }
  .specify .back { display: flex; padding: 10px; border-radius: 12px; color: var(--muted); }
  .specify .back:hover, .specify .back:focus-visible { background: var(--fill); color: var(--specify-foreground); }
  .setting { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; min-height: 56px; padding: 9px 9px 9px 10px; }
  .setting + .setting { border-top: 1px solid var(--line); }
  .setting-name { flex: 1; font-size: 13px; font-weight: 500; line-height: 18px; }
  .setting-hint { display: block; color: var(--muted); font-size: 12px; font-weight: 400; line-height: 16px; }

  .choice { display: flex; padding: 3px; border-radius: 11px; background: var(--lift); }
  .specify .choice button { padding: 4px 11px; border-radius: 8px; color: var(--muted); font-size: 13px; line-height: 18px; }
  .specify .choice button:hover, .specify .choice button:focus-visible { color: var(--specify-foreground); }
  .specify .choice button[aria-checked="true"] { background: var(--specify-background); color: var(--specify-foreground); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }

  .specify .switch { position: relative; flex: none; width: 40px; height: 24px; border: 1px solid transparent; border-radius: 12px; background: var(--line-strong); transition: background-color 0.15s ease; }
  .switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.25, 1); }
  .specify .switch:hover, .specify .switch:focus-visible { border-color: var(--specify-foreground); }
  .specify .switch[aria-checked="true"] { background: var(--specify-accent); }
  .switch[aria-checked="true"]::after { transform: translateX(16px); }

  .specify .plain { padding: 6px 13px; border-radius: 10px; background: var(--lift); font-size: 13px; font-weight: 500; line-height: 18px; }
  .specify .plain:hover, .specify .plain:focus-visible { background: var(--line); }

  .specify select { all: initial; box-sizing: border-box; flex: 1 0 100%; min-width: 0; padding: 6px 30px 6px 12px; overflow: hidden; border: 1px solid transparent; border-radius: 10px; background: var(--lift); color: inherit; color-scheme: inherit; font: inherit; font-size: 13px; font-weight: 500; line-height: 18px; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .specify select:hover:enabled, .specify select:focus-visible { border-color: var(--specify-foreground); }
  .specify select:disabled { color: var(--muted); cursor: default; }
  .setting select + svg { position: absolute; right: 21px; bottom: 18px; color: var(--muted); pointer-events: none; }
  .setting select:disabled + svg { visibility: hidden; }

  /* Below this size a phone zooms the page to what is pressed. */
  @media (pointer: coarse) { .specify select { font-size: 16px; } }
  @media (prefers-reduced-motion: reduce) {
    .menu { animation: none; }
    .switch, .switch::after { transition: none; }
  }
`;
