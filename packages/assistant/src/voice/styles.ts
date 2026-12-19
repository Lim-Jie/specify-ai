import type { WidgetPosition } from "@fasterfixes/core";
import {
  CONTRAST_FILTER,
  PICTURE_VIEWER_CSS,
} from "@fasterfixes/widget/internal";

import { CREW_WIDTH, PANEL_WIDTH, placeParts } from "../layout.js";

/** Everything the second file shows. Flat colours and thin lines; only the orb has depth. */
export function voiceCss(position: WidgetPosition) {
  const place = placeParts(position);
  return `
  .panel {
    position: fixed;
    z-index: var(--z);
    ${place.panel}
    width: ${PANEL_WIDTH}px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 14px/1.45 var(--font);
    text-align: center;
    box-shadow: var(--shadow);
  }
  .panel-body { max-height: calc(100vh - 110px); overflow: hidden auto; }
  h2, p, ol, ul { margin: 0; }
  .corner { position: absolute; z-index: 1; top: 8px; right: 8px; display: flex; }
  .corner .icon-button { color: var(--faint); }
  .corner .icon-button:hover, .corner .icon-button:focus-visible { color: var(--text); }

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
  .crew-member .orb { width: 34px; height: 34px; filter: grayscale(1); opacity: 0.45; transition: filter 0.3s, opacity 0.3s; }
  .crew-member[data-thinking] .orb { filter: none; opacity: 1; }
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

  /* Room for the orb at its widest, so nothing around it moves. */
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
  .orb { display: block; width: 100%; height: 100%; border-radius: 50%; will-change: transform; }
  .orb canvas { display: block; width: 100%; height: 100%; }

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

  /* Over the Faster Fixes button too, which stands where the text box is. */
  .log-backdrop, .log, .log:not([hidden]) ~ .popup { z-index: 2147483647; }
  .log-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.24); animation: log-fade 0.2s ease-out; }
  .log-backdrop.closing { animation: log-fade 0.2s ease-in reverse forwards; }
  .log {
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
  .log[data-from="right"] { right: 0; border-left: 1px solid var(--line); animation-name: log-from-right; }
  .log[data-from="left"] { left: 0; border-right: 1px solid var(--line); animation-name: log-from-left; }
  .log.closing { animation-duration: 0.2s; animation-timing-function: ease-in; animation-fill-mode: forwards; }
  .log.closing[data-from="right"] { animation-name: log-to-right; }
  .log.closing[data-from="left"] { animation-name: log-to-left; }
  @keyframes log-fade { from { opacity: 0; } }
  @keyframes log-from-right { from { transform: translateX(100%); } }
  @keyframes log-from-left { from { transform: translateX(-100%); } }
  @keyframes log-to-right { to { transform: translateX(100%); } }
  @keyframes log-to-left { to { transform: translateX(-100%); } }

  .log-head { display: flex; flex: none; align-items: center; padding: 8px 10px 8px 20px; border-bottom: 1px solid var(--line); }
  .log-head h2 { flex: 1; font-size: 14px; font-weight: 600; }
  .log-empty { flex: 1; padding: 40px 20px; color: var(--muted); text-align: center; }
  .entries {
    flex: 1 1 auto;
    min-height: 0;
    padding: 20px 20px 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
  }
  .entry { position: relative; padding: 0 0 22px 22px; }
  /* The line runs from one dot to the next, and stops at the last. */
  .entry::before { content: ""; position: absolute; top: 6px; bottom: -6px; left: 4px; width: 1px; background: var(--line); }
  .entry:last-child::before { display: none; }
  .entry::after { content: ""; position: absolute; top: 5px; left: 0; width: 9px; height: 9px; border-radius: 50%; background: var(--faint); }
  .entry.assistant::after { background: #2b6ff5; }
  .entry.note::after { left: 2px; width: 5px; height: 5px; top: 8px; background: var(--line-strong); }
  .entry-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 2px; }
  .entry-head strong { font-size: 13px; font-weight: 600; }
  .entry-head time { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .entry p { overflow-wrap: anywhere; color: var(--body); }
  .entry.note p { color: var(--muted); font-size: 13px; }
  .log-foot { flex: none; padding: 12px 12px 10px 20px; border-top: 1px solid var(--line); }
  .composer { display: flex; gap: 4px; }
  .text-button {
    display: block;
    margin: 6px 0 0 -8px;
    padding: 5px 8px;
    border: 0;
    background: none;
    color: var(--muted);
    font: 13px/18px var(--font);
    cursor: pointer;
  }
  .text-button:hover, .text-button:focus-visible { background: var(--fill); color: var(--text); }

  .popup {
    position: fixed;
    z-index: var(--z);
    ${place.popup}
    display: grid;
    grid-template: minmax(0, 1fr) / 180px minmax(0, 1fr);
    width: min(480px, calc(100vw - 24px));
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 14px/20px var(--font);
    box-shadow: var(--shadow);
  }
  @media (min-width: 1000px) {
    .popup { max-height: max(260px, calc(100vh - var(--view-height, 0px) - 48px)); }
    .popup[data-flipped] { ${place.popupFlipped} }
  }
  .popup-pictures { display: grid; min-height: 0; border-right: 1px solid var(--line); }
  .popup-picture { display: block; position: relative; margin: 0; padding: 0; overflow: hidden; border: 0; background: var(--fill); font: inherit; cursor: zoom-in; }
  .popup-picture + .popup-picture { border-top: 1px solid var(--line); }
  .popup-picture:not(:only-child) { min-height: 108px; }
  .popup-picture img { position: absolute; max-width: none; transition: opacity 0.2s; }
  .popup-picture img:not([src]) { display: none; }
  .popup-picture:hover img, .popup-picture:focus-visible img { opacity: 0.86; }
  .popup-picture[data-old] img { opacity: 0.4; }
  .popup-picture-name { position: absolute; top: 6px; left: 6px; padding: 1px 6px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font-size: 11px; line-height: 16px; }
  .popup-text { display: flex; grid-column: 2; flex-direction: column; min-height: 0; padding: 8px 14px 16px 16px; }
  .popup-head { display: flex; flex: none; align-items: center; min-height: 34px; margin-right: -8px; }
  .popup-question { flex: 1; color: var(--muted); font-size: 13px; }
  /* Without a picture the words take its place. */
  .popup-pictures[hidden] + .popup-text { grid-column: 1 / -1; }
  .popup h2 { flex: none; margin-top: 2px; font-size: 15px; font-weight: 600; }
  .popup-description { min-height: 40px; max-height: 100px; margin-top: 4px; overflow-y: auto; color: var(--body); font-size: 13px; }
  .popup-values { display: grid; grid-template-rows: minmax(0, 1fr); min-height: 0; }
  .popup-values:not(:empty) { min-height: 84px; }
  .changes { display: grid; gap: 6px; max-height: 132px; margin: 10px 0 0; padding: 10px 0 0; overflow-y: auto; border-top: 1px solid var(--line); font-size: 12px; line-height: 17px; list-style: none; }
  .changes li { display: grid; overflow-wrap: anywhere; }
  .change-name, .change-rest { color: var(--muted); }
  .change-of { margin-bottom: 2px; font-weight: 600; }
  .change-value { font-variant-numeric: tabular-nums; }
  .swatch { display: inline-block; width: 11px; height: 11px; margin-right: 4px; border: 1px solid rgba(0, 0, 0, 0.15); vertical-align: -1px; }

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
  .view-layer { container-type: inline-size; }
  @container (max-width: 340px) {
    .colour-code { display: none; }
    .colour-name { width: 66px; }
  }

  ${PICTURE_VIEWER_CSS}

  .popup-error { flex: none; margin-top: 8px; color: var(--danger); font-size: 13px; }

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
  .icon-button[aria-pressed="true"], .icon-button.confirm { color: var(--confirm); }
  .icon-button.danger { color: var(--danger); }
  .view-bar .icon-button { width: 28px; height: 28px; }
  .view-bar .icon-button:hover, .view-bar .icon-button:focus-visible { background: var(--line); }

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
  .view-layer { position: absolute; inset: 0; overflow: hidden; visibility: hidden; }
  .view[data-spotlight="true"] {
    /* Over the pins of the page, which have the same. */
    z-index: var(--z);
    top: auto;
    left: auto;
    ${place.view}
    overflow: clip;
    border: 1px solid var(--line);
    background: var(--surface);
    opacity: 1;
    box-shadow: var(--shadow);
    pointer-events: auto;
  }
  .view[data-spotlight="true"] .view-layer { visibility: visible; }
  .view[data-spotlight="true"] .view-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 34px;
    padding: 0 3px 0 12px;
    border-bottom: 1px solid var(--line);
    background: var(--fill);
    color: var(--text);
    font: 13px/1 var(--font);
  }
  .view-title { min-width: 0; overflow: hidden; font-weight: 600; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
  .view-path { flex: 1; overflow: hidden; line-height: 1.4; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }

  .target {
    position: fixed;
    z-index: calc(var(--z) - 2);
    inset: 0;
    pointer-events: none;
  }
  .view-layer .target { position: absolute; z-index: auto; }
  .target-corner {
    position: absolute;
    top: 0;
    left: 0;
    clip-path: polygon(0 0, 100% 0, 100% 3px, 3px 3px, 3px 100%, 0 100%);
    -webkit-backdrop-filter: ${CONTRAST_FILTER};
    backdrop-filter: ${CONTRAST_FILTER};
    transform-origin: 0 0;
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
    fill: var(--assistant);
    stroke: #fff;
    stroke-width: 1.5;
    stroke-linejoin: round;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
    will-change: transform;
  }
  .target-name {
    position: absolute;
    top: 0;
    left: 0;
    max-width: 260px;
    padding: 4px 7px;
    overflow: hidden;
    background: #15803d;
    color: #fff;
    font: 600 12px/1.2 var(--font);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .view-layer .target-name { max-width: 170px; padding: 3px 6px; font-size: 10px; }

  @media (max-width: 999px) {
    .popup { top: 12px; right: 12px; bottom: auto; left: auto; }
  }
  @media (max-width: 759px) {
    .view[data-spotlight="true"] { top: 12px; right: auto; bottom: auto; left: 12px; }
    /* Leaves the room to the view. */
    .panel[data-spotlight="true"] .stage { height: 124px; padding-top: 8px; }
    .panel[data-spotlight="true"] .face { width: 84px; height: 84px; }
    .panel[data-spotlight="true"] .caption { height: 44px; }
    .panel[data-spotlight="true"] .controls { padding-bottom: 14px; }
  }
  /* No room beside the panel, so the box goes in its empty corner. */
  @media (max-width: 580px) {
    .crew { top: 8px; right: auto; left: 8px; width: auto; border: 0; background: none; }
    .crew-member { width: 40px; height: 40px; }
    .crew-member + .crew-member { border: 0; }
    .crew-member .orb { width: 28px; height: 28px; }
    .crew-role { right: auto; left: calc(100% + 4px); }
  }
  @media (max-width: 480px) {
    .panel {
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
    .popup { grid-template-columns: 112px minmax(0, 1fr); }
    /* Smaller text makes iOS zoom into the page on focus. */
    .field { font-size: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .live::after { animation: none; }
    .log, .log.closing, .log-backdrop, .log-backdrop.closing { animation-duration: 1ms; }
  }
`;
}
