import type { WidgetPosition } from "@workspace/widget-core";
import {
  COMPARE_CARD_CSS,
  FLAG_CSS,
  PICTURE_VIEWER_CSS,
} from "@workspace/widget/internal";

import {
  CREW_WIDTH,
  PANEL_WIDTH,
  placeParts,
  CHANGE_ROW,
  SPECTATOR_BAR,
} from "../layout.js";

/** Everything the second file shows. Flat colours and thin lines; only the ball has depth. */
export function voiceCss(position: WidgetPosition) {
  const place = placeParts(position);
  return `
  .dock {
    position: fixed;
    z-index: var(--z);
    ${place.dock}
    width: ${PANEL_WIDTH}px;
  }
  .panel {
    position: relative;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 14px/1.45 var(--font);
    text-align: center;
    box-shadow: var(--shadow);
  }
  .panel-body { max-height: calc(100vh - 110px); overflow: hidden auto; }
  .change-row:not([hidden]) + .panel .panel-body { max-height: calc(100vh - 110px - ${CHANGE_ROW}px); }
  h2, p, ol, ul { margin: 0; }
  .corner { position: absolute; z-index: 1; top: 8px; right: 8px; display: flex; }
  .corner .icon-button { color: var(--faint); }
  .corner .icon-button:hover, .corner .icon-button:focus-visible { color: var(--text); }

  .model { position: absolute; z-index: 2; top: 8px; left: 8px; text-align: left; }
  .model button { margin: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  .model .model-open { display: flex; align-items: center; gap: 6px; height: 38px; padding: 0 8px; font-size: 13px; }
  .model-name { font-weight: 600; }
  .model-time { color: var(--muted); font-variant-numeric: tabular-nums; }
  .model-time:empty { display: none; }
  .model-open svg { color: var(--muted); }
  .model .model-open:hover, .model .model-open:focus-visible, .model .model-open[aria-expanded="true"], .model .model-row:hover, .model .model-row:focus-visible { background: var(--fill); }
  .model-list { position: absolute; top: calc(100% + 4px); left: 0; width: 216px; padding: 4px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); }
  .model-head { display: flex; justify-content: space-between; padding: 6px 8px 4px 30px; color: var(--muted); font-size: 12px; line-height: 16px; }
  .model .model-row { display: grid; grid-template-columns: 14px 1fr auto; align-items: center; gap: 8px; width: 100%; padding: 8px; font-size: 13px; line-height: 18px; text-align: left; }
  .model-row svg { visibility: hidden; }
  .model-row[aria-checked="true"] { font-weight: 600; }
  .model-row[aria-checked="true"] svg { visibility: visible; }
  .model-row .model-time { font-weight: 400; }

  .crew {
    position: absolute;
    top: -1px;
    width: ${CREW_WIDTH}px;
    padding: 0;
    border: 1px solid var(--line);
    ${place.crew}
    background: var(--surface);
    list-style: none;
  }
  .crew-member { position: relative; display: grid; place-items: center; height: 56px; }
  .crew-member + .crew-member { border-top: 1px solid var(--line); }
  .crew-member .ball { width: 34px; height: 34px; filter: grayscale(1); opacity: 0.45; transition: filter 0.3s, opacity 0.3s; }
  .crew-member[data-thinking] .ball { filter: none; opacity: 1; }
  .crew-member:focus-visible { background: var(--fill); }
  .crew-role {
    position: absolute;
    z-index: 2;
    top: 50%;
    ${place.crewRole}
    display: grid;
    gap: 1px;
    width: 188px;
    padding: 8px 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--muted);
    font-size: 12px;
    line-height: 17px;
    text-align: left;
    transform: translateY(-50%);
    visibility: hidden;
  }
  .crew-role strong { color: var(--text); font-size: 13px; font-weight: 600; }
  .crew-member:hover .crew-role, .crew-member:focus .crew-role { visibility: visible; }

  /* Room for the ball at its widest, so nothing around it moves. */
  .stage { display: grid; place-items: center; height: 248px; padding-top: 16px; }
  .face {
    display: block;
    width: 160px;
    height: 160px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }
  .face:disabled { cursor: default; }
  .face:focus-visible { filter: brightness(0.9); }
  .ball { display: block; width: 100%; height: 100%; border-radius: 50%; will-change: transform; }
  .ball canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }

  .caption {
    height: 66px;
    margin: 0 28px;
    overflow: hidden;
    font-size: 15px;
    line-height: 22px;
    overflow-wrap: anywhere;
    scroll-behavior: smooth;
    transition: opacity 0.2s;
  }
  .caption[data-full] { mask-image: linear-gradient(transparent, #000 22px); }
  .caption[data-role="user"] { color: var(--body); }
  .caption.faded { opacity: 0; transition-duration: 0.8s; }
  .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  /* Words still being said. */
  .live::after {
    content: "";
    display: inline-block;
    width: 2px;
    height: 1em;
    margin-left: 3px;
    background: var(--user);
    vertical-align: -2px;
    animation: saying 1s steps(2, jump-none) infinite;
  }
  @keyframes saying { to { opacity: 0.15; } }

  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 34px;
    margin: 4px 20px 0;
    color: var(--muted);
    font-size: 13px;
  }
  .notice { display: flex; align-items: center; gap: 2px; }
  .notice:empty { display: none; }
  .notice .icon-button { width: 34px; height: 34px; }

  .controls { display: flex; justify-content: center; gap: 16px; padding: 8px 0 22px; }
  .controls .icon-button { width: 48px; height: 48px; background: var(--fill); }
  .controls .icon-button:hover, .controls .icon-button:focus-visible { background: var(--line); }
  /* Out of the way of what there is to see. */
  .panel[data-spectating] .stage { height: 124px; padding-top: 8px; }
  .panel[data-spectating] .face { width: 84px; height: 84px; }
  .panel[data-spectating] .caption { height: 44px; }
  .panel[data-spectating] .controls { padding-bottom: 14px; }

  /* One line over the panel, and in the conversation over the text box. */
  .change-row {
    display: flex;
    align-items: center;
    gap: 2px;
    height: ${CHANGE_ROW}px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 14px/20px var(--font);
    box-shadow: var(--shadow);
  }
  .dock .change-row:has(+ .panel:not([hidden])) { border-bottom: 0; }
  .change-open { display: flex; flex: 1; align-items: center; gap: 12px; align-self: stretch; min-width: 0; margin: 0; padding: 8px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .change-row > :last-child { margin-right: 8px; }
  .change-open:hover, .change-open:focus-visible { background: var(--fill); }
  .change-picture { position: relative; flex: none; align-self: stretch; width: 78px; overflow: hidden; background: var(--fill); }
  .change-picture img { position: absolute; max-width: none; transition: opacity 0.2s; }
  .change-picture img:not([src]) { display: none; }
  .change-picture[data-old] img { opacity: 0.4; }
  .change-words { display: grid; flex: 1; min-width: 0; }
  .change-picture[hidden] + .change-words { padding-left: 6px; }
  .change-title, .change-about { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .change-title { font-weight: 600; }
  .change-about { color: var(--muted); font-size: 13px; }
  .change-about[data-error] { color: var(--danger); white-space: normal; line-height: 17px; }

  /* Over the Specify button too, which stands where the text box is. */
  .sheet-backdrop, .sheet { z-index: 2147483647; }
  .sheet-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.24); animation: sheet-fade 0.2s ease-out; }
  .sheet-backdrop.closing { animation: sheet-fade 0.2s ease-in reverse forwards; }
  .sheet {
    position: fixed;
    top: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    width: min(420px, 100vw);
    background: var(--surface);
    color: var(--text);
    font: 14px/20px var(--font);
    animation: 0.26s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .sheet[data-from="right"] { right: 0; border-left: 1px solid var(--line); animation-name: sheet-from-right; }
  .sheet[data-from="left"] { left: 0; border-right: 1px solid var(--line); animation-name: sheet-from-left; }
  .sheet.closing { animation-duration: 0.2s; animation-timing-function: ease-in; animation-fill-mode: forwards; }
  .sheet.closing[data-from="right"] { animation-name: sheet-to-right; }
  .sheet.closing[data-from="left"] { animation-name: sheet-to-left; }
  @keyframes sheet-fade { from { opacity: 0; } }
  @keyframes sheet-from-right { from { transform: translateX(100%); } }
  @keyframes sheet-from-left { from { transform: translateX(-100%); } }
  @keyframes sheet-to-right { to { transform: translateX(100%); } }
  @keyframes sheet-to-left { to { transform: translateX(-100%); } }
  .sheet-head { display: flex; flex: none; align-items: center; gap: 2px; padding: 8px 10px 8px 12px; border-bottom: 1px solid var(--line); }
  .sheet-head .icon-button { color: var(--muted); }
  .sheet-head .icon-button:hover, .sheet-head .icon-button:focus-visible { color: var(--text); }
  .sheet-title { flex: 1; padding-left: 8px; font-size: 14px; font-weight: 600; }

  /* As wide as the list of sent changes, whose cards it shows. */
  .change-sheet {
    --specify-background: var(--surface);
    --specify-foreground: var(--text);
    --specify-font-family: var(--font);
    --specify-radius: 0px;
    width: min(760px, 100vw);
  }
  .change-body { flex: 1; min-height: 0; padding: 20px; overflow-y: auto; overscroll-behavior: contain; }
  .change-foot { display: flex; flex: none; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--line); }
  .change-buttons { display: flex; gap: 8px; }
  .change-error { flex: 1; min-width: 200px; color: var(--danger); font-size: 13px; }
  .button { margin: 0; padding: 8px 16px; border: 1px solid var(--line); background: none; color: var(--text); font: 500 14px/20px var(--font); cursor: pointer; }
  .button:hover, .button:focus-visible { border-color: var(--line-strong); background: var(--fill); }
  .button.primary { border-color: transparent; background: var(--accent); color: var(--on-accent); }
  .button.primary:hover { filter: brightness(0.94); }
  .button.primary:focus-visible { filter: brightness(0.84); }

  ${COMPARE_CARD_CSS}

  .picker, .past-row { margin: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .picker:hover, .picker:focus-visible, .past-row:hover, .past-row:focus-visible { background: var(--fill); }
  .picker { display: flex; align-items: center; gap: 6px; min-width: 0; margin-right: auto; padding: 9px 8px; font-weight: 600; }
  .picker svg { flex: none; color: var(--muted); transition: transform 0.15s; }
  .picker[aria-expanded="true"] svg { transform: rotate(180deg); }
  .picker-title, .past-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .past { display: flex; flex: none; flex-direction: column; max-height: 60%; padding: 12px 12px 8px; border-bottom: 1px solid var(--line); }
  .past h3 { margin: 0; padding: 0 8px 6px; color: var(--muted); font-size: 12px; font-weight: 500; line-height: 16px; }
  .past-list { min-height: 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
  .past-list[inert] { opacity: 0.5; }
  .past-row { display: grid; gap: 1px; width: 100%; padding: 8px; }
  .past-when { color: var(--muted); font-size: 12px; line-height: 16px; }
  .past-status { padding: 6px 8px; color: var(--muted); font-size: 13px; }
  .log-empty { flex: 1; padding: 40px 20px; color: var(--muted); text-align: center; }
  .entries {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 16px;
    min-height: 0;
    padding: 20px;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
  }
  .entry { position: relative; flex: none; max-width: 92%; }
  .entry p { overflow-wrap: anywhere; }
  .entry.user { align-self: flex-end; max-width: 84%; padding: 8px 12px; background: var(--fill); }
  .entry.note { max-width: none; color: var(--muted); font-size: 13px; text-align: center; }
  .log-foot { flex: none; padding: 12px; border-top: 1px solid var(--line); }
  .composer { display: flex; gap: 8px; }
  .log-change:has(> :not([hidden])) { margin-bottom: 12px; }
  .log-change .change-row { box-shadow: none; }

  .colour-box {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    align-items: flex-end;
    gap: 2px;
    padding: 8px 4px 8px 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 12px/18px var(--font);
    box-shadow: var(--shadow);
    pointer-events: auto;
  }
  .colour-rows { display: grid; gap: 4px; }
  .colour-row { display: flex; align-items: center; gap: 6px; }
  .colour-name { width: 76px; color: var(--muted); }
  .colour-swatch { width: 22px; height: 22px; margin: 0; padding: 0; border: 1px solid var(--line-strong); background: none; cursor: pointer; appearance: none; }
  .colour-swatch::-webkit-color-swatch-wrapper { padding: 0; }
  .colour-swatch::-webkit-color-swatch { border: 0; }
  .colour-swatch::-moz-color-swatch { border: 0; }
  .colour-swatch:focus-visible { border-color: var(--text); }
  .colour-code { width: 68px; height: 24px; margin: 0; padding: 0 5px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 12px/1 var(--font); font-variant-numeric: tabular-nums; }
  .colour-code:focus { border-color: var(--line-strong); }
  .colour-box .icon-button { width: 26px; height: 26px; }

  ${PICTURE_VIEWER_CSS}

  .field {
    display: block;
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 8px 10px;
    border: 1px solid transparent;
    background: var(--fill);
    color: var(--text);
    font: 14px/1.45 var(--font);
  }
  .field::placeholder { color: var(--muted); opacity: 1; }
  .field:focus { border-color: var(--line-strong); background: var(--surface); }

  .icon-button {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--body);
    cursor: pointer;
  }
  .icon-button:hover, .icon-button:focus-visible { background: var(--fill); color: var(--text); }
  .icon-button.primary { background: var(--accent); color: var(--on-accent); }
  .icon-button.primary:hover { filter: brightness(0.94); }
  .icon-button.primary:focus-visible { filter: brightness(0.84); }
  .icon-button.danger { color: var(--danger); }

  /* Laid out at full size and over the page, only transparent: off the screen,
     the site's lazy images and scroll effects would never run in it. */
  .view {
    position: fixed;
    z-index: -1;
    top: 0;
    left: 0;
    opacity: 0;
    pointer-events: none;
  }
  .view-bar { display: none; }
  /* Clip and not hidden: a script of the site could scroll a hidden box. */
  .view-stage { position: relative; overflow: clip; }
  .view-frame { display: block; border: 0; background: #fff; transform-origin: 0 0; }
  .view-layer { position: absolute; inset: 0; overflow: hidden; visibility: hidden; pointer-events: none; }
  /* Nothing to see: the page under it shows where it is. */
  .view-scroll { position: absolute; inset: 0 0 ${SPECTATOR_BAR}px; overflow: hidden scroll; overscroll-behavior: contain; scrollbar-width: none; visibility: hidden; }
  .view-scroll::-webkit-scrollbar { display: none; }
  .view[data-spectating] {
    /* Over the pins of the page, which have the same. */
    z-index: var(--z);
    right: 0;
    bottom: 0;
    overflow: clip;
    background: var(--surface);
    opacity: 1;
    pointer-events: auto;
    animation: spectator-in 0.2s ease-out;
  }
  @keyframes spectator-in { from { opacity: 0; } }
  /* The frame around the page, in the colour of the bar. */
  .view[data-spectating]::after {
    content: "";
    position: absolute;
    z-index: 1;
    inset: ${SPECTATOR_BAR}px 0 0;
    border: 4px solid var(--accent);
    border-top: 0;
    pointer-events: none;
  }
  .view[data-spectating] .view-layer { bottom: ${SPECTATOR_BAR}px; visibility: visible; }
  .view[data-spectating] .view-scroll { visibility: visible; }
  .view[data-spectating] .view-bar {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    height: ${SPECTATOR_BAR}px;
    padding-left: 14px;
    ${place.bar}
    background: var(--accent);
    color: var(--on-accent);
    font: 13px/18px var(--font);
  }
  .view-title { flex: none; font-weight: 600; }
  .view-title::before {
    content: "";
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 8px;
    border-radius: 50%;
    background: currentColor;
    vertical-align: 1px;
    animation: saying 1s ease-in-out infinite alternate;
  }
  .view-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .view-summary { flex: none; padding-right: 14px; font-variant-numeric: tabular-nums; }

  ${FLAG_CSS}
  .flags { --pin-font: var(--font); position: absolute; inset: 0; }
  .view-layer .pin { visibility: hidden; }
  .view[data-spectating] .view-layer .pin { visibility: visible; }
  /* As the Widget has it around a pin, held back a moment in the same way. */
  .flag-shade { position: absolute; inset: 0; background: rgba(9, 9, 11, 0.55); animation: spectator-in 0.16s ease-out 0.07s backwards; }

  .target {
    position: fixed;
    z-index: calc(var(--z) - 2);
    inset: 0;
    pointer-events: none;
  }
  .view-layer .target { position: absolute; z-index: auto; }
  .target-outline {
    --round: max(6px, calc(var(--radius, 0px) + 4px));
    position: absolute;
    top: 0;
    left: 0;
    border: 2px solid var(--accent);
    border-radius: var(--round);
    /* As around the arrow: it parts the line from a page of the same colour. */
    box-shadow: 0 0 0 1px var(--on-accent);
    opacity: 0;
  }
  .target-outline::after {
    content: "";
    position: absolute;
    inset: -7px;
    border: 5px solid var(--accent);
    border-radius: calc(var(--round) + 5px);
    opacity: 0.22;
  }
  .target-arrow {
    position: absolute;
    top: 0;
    left: 0;
    width: 24px;
    height: 29px;
    /* The tip is drawn a little inside the picture. */
    margin: -1.8px 0 0 -1.8px;
    overflow: visible;
    fill: var(--accent);
    stroke: var(--on-accent);
    stroke-width: 1.5;
    stroke-linejoin: round;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    will-change: transform;
  }
  .target-name {
    position: absolute;
    top: 0;
    left: 0;
    max-width: min(260px, 45vw);
    height: 22px;
    padding: 0 8px;
    overflow: hidden;
    border-radius: 5px;
    background: var(--accent);
    color: var(--on-accent);
    box-shadow: 0 0 0 1px var(--on-accent);
    font: 600 12px/22px var(--font);
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0;
  }

  @media (max-width: 759px) {
    /* Only the buttons, or the panel would hide half of the view. */
    .panel[data-spectating] .stage, .panel[data-spectating] .caption { display: none; }
    .panel[data-spectating] .controls { padding-top: 48px; }
  }
  /* No room beside the panel, so the box goes in its empty corner. */
  @media (max-width: 580px) {
    .crew { top: 8px; right: auto; left: 8px; width: auto; border: 0; background: none; }
    .crew-member { width: 40px; height: 40px; }
    .crew-member + .crew-member { border: 0; }
    .crew-member .ball { width: 28px; height: 28px; }
    .crew-role { right: auto; left: calc(100% + 4px); }
    .model { left: 52px; }
    .model-list { left: -44px; }
  }
  @media (max-width: 480px) {
    .dock {
      top: auto;
      right: 12px;
      bottom: 88px;
      left: 12px;
      width: auto;
      transform: none;
    }
    .panel-body { max-height: calc(100dvh - 114px); }
    .stage { height: 216px; }
    .face { width: 138px; height: 138px; }
    /* Smaller text makes iOS zoom into the page on focus. */
    .field { font-size: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .live::after { animation: none; }
    .sheet, .sheet.closing, .sheet-backdrop, .sheet-backdrop.closing { animation-duration: 1ms; }
    .view[data-spectating], .view-title::before { animation: none; }
  }
`;
}
