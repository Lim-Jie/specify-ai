import { ASSISTANT_INK, ASSISTANT_INK_DARK } from "../menu-styles.js";
import type { WidgetPosition } from "@workspace/widget-core";
import {
  COMPARE_CARD_CSS,
  FLAG_CSS,
  PICTURE_VIEWER_CSS,
} from "@workspace/widget/internal";

import { placeParts, SPECTATOR_BAR } from "../layout.js";

/** Everything the second file shows. Soft corners and flat colours; only the ball has depth. */
export function voiceCss(position: WidgetPosition, hasOldButtons: boolean) {
  const place = placeParts(position, hasOldButtons);
  return `
  :host { --lift: #e9e9ec; --blue: #4d92ff; --sent: #15803d; --soft-shadow: 0 2px 4px rgba(0, 0, 0, 0.05), 0 14px 40px rgba(0, 0, 0, 0.18); }
  :host([data-theme="dark"]) { --lift: #29292d; --sent: #22a35a; --soft-shadow: 0 14px 40px rgba(0, 0, 0, 0.5); }

  /* What belongs to the assistant has colours of its own in both themes, so
     it is never taken for the menu. */
  .panel, .view-bar {
    --surface: ${ASSISTANT_INK};
    --side: #0c0c0c;
    --text: #f5f5f5;
    --body: #cccccc;
    --muted: #9c9c9c;
    --line: #2e2e2e;
    --line-strong: #666666;
    --fill: #272727;
    --lift: #363636;
    --danger: #ff9a9a;
    --user: #7db2ff;
    --sent: #22a35a;
    color-scheme: dark;
  }
  /* Lighter there, or it would sink into a black page. */
  :host([data-theme="dark"]) .panel, :host([data-theme="dark"]) .view-bar {
    --surface: ${ASSISTANT_INK_DARK};
    --side: #151515;
    --muted: #a8a8a8;
    --line: #383838;
    --fill: #303030;
    --lift: #3f3f3f;
  }

  .dock {
    position: fixed;
    z-index: var(--z);
    ${place.dock}
  }
  .panel {
    display: flex;
    border-radius: 24px;
    background: var(--surface);
    color: var(--text);
    font: 14px/20px var(--font);
    box-shadow: 0 0 0 1px var(--line), var(--soft-shadow);
    transform-origin: ${position.includes("left") ? "left" : "right"} bottom;
    animation: panel-in 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
  }
  @keyframes panel-in { from { opacity: 0; transform: scale(0.9); } }
  /* The agents, one under the other, with the one at work marked. */
  .panel-side { position: relative; z-index: 1; display: flex; flex: none; flex-direction: column; gap: 8px; padding: 10px 8px 8px; border-right: 1px solid var(--line); border-radius: 24px 0 0 24px; background: var(--side); }
  .panel-main { display: flex; flex: 1; flex-direction: column; min-width: 0; padding: 8px; }
  .window-dots { display: flex; justify-content: center; margin: 0 -8px; }
  .window-dot { display: grid; place-items: center; width: 20px; height: 24px; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; }
  .window-sign { border-radius: 50%; background: var(--dot); fill: none; stroke: transparent; stroke-width: 2.6; stroke-linecap: round; }
  .window-dot.close { --dot: #ed6a5e; }
  .window-dot.minimise { --dot: #f5bf4f; }
  .window-dot.expand { --dot: #61c554; }
  .window-dots:hover .window-sign, .window-dot:focus-visible .window-sign { stroke: rgba(0, 0, 0, 0.6); }
  .window-dot:focus-visible .window-sign { box-shadow: 0 0 0 2px var(--side), 0 0 0 4px var(--text); }
  /* No pointer to find out with what each one does, and a finger to hit it. */
  @media (hover: none) {
    .window-dot { width: 24px; height: 28px; }
    .window-sign { stroke: rgba(0, 0, 0, 0.6); }
  }
  .who { display: grid; flex: 1; min-width: 0; padding-left: 6px; line-height: 18px; }
  .who strong { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .state { overflow: hidden; color: var(--muted); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
  /* One question at a time: the change takes the place of who is at work. */
  .panel-change:has(> :not([hidden])) { margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
  h2, p, ol, ul { margin: 0; }

  .model { position: relative; width: fit-content; max-width: 100%; margin-top: 6px; overflow-wrap: anywhere; text-align: left; }
  .model button { margin: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  .model .model-open { display: flex; max-width: 100%; align-items: center; gap: 6px; height: 32px; padding: 0 9px; border-radius: 10px; color: var(--muted); font-size: 13px; }
  .model-name { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
  .model-time { color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .model-time:empty { display: none; }
  .model .model-open:hover, .model .model-open:focus-visible, .model .model-open[aria-expanded="true"] { background: var(--fill); color: var(--text); }
  .model-list { position: absolute; z-index: 2; bottom: calc(100% + 4px); left: 0; width: 216px; max-height: min(340px, 50vh); overflow-y: auto; padding: 5px; border: 1px solid var(--line); border-radius: 15px; background: var(--surface); box-shadow: var(--soft-shadow); }
  .model-head { display: flex; justify-content: space-between; padding: 6px 8px 4px 30px; color: var(--muted); font-size: 12px; line-height: 16px; }
  .model .model-row { display: grid; grid-template-columns: 14px 1fr auto; align-items: center; gap: 8px; width: 100%; padding: 8px; border-radius: 10px; font-size: 13px; line-height: 18px; text-align: left; }
  .model .model-row:hover, .model .model-row:focus-visible { background: var(--fill); }
  .model-row svg { visibility: hidden; }
  .model-row[aria-checked="true"] { font-weight: 600; }
  .model-row[aria-checked="true"] svg { visibility: visible; }
  .model-row .model-time { font-weight: 400; }
  .model-plan { padding: 0 9px; color: var(--muted); font-size: 12px; line-height: 16px; }
  .model-plan a { color: inherit; }

  /* Room for one more, who comes back before the next one leaves. */
  .crew { display: grid; flex: 1; align-content: start; justify-items: center; gap: 8px; min-height: 84px; padding: 0; list-style: none; }
  .crew-member { position: relative; border-radius: 50%; }
  .crew-member:focus-visible { box-shadow: 0 0 0 2px var(--text); }
  .crew-place { display: block; width: 38px; height: 38px; }
  .panel .ball { position: relative; z-index: 1; }
  .marks { display: none; }
  .crew-place .marks { position: absolute; inset: 0; display: block; width: 100%; height: 100%; fill: none; stroke: #101010; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; animation: marks-in 0.45s ease-out; }
  @keyframes marks-in { from { opacity: 0; } }
  .crew-role {
    position: absolute;
    z-index: 2;
    top: 0;
    left: calc(100% + 16px);
    display: grid;
    gap: 1px;
    width: 200px;
    padding: 9px 12px;
    border: 1px solid var(--line);
    border-radius: 13px;
    background: var(--surface);
    box-shadow: var(--soft-shadow);
    color: var(--muted);
    font-size: 12px;
    line-height: 17px;
    text-align: left;
    visibility: hidden;
  }
  .crew-role strong { color: var(--text); font-size: 13px; font-weight: 600; }
  .crew-member:hover .crew-role, .crew-member:focus .crew-role { visibility: visible; }

  .talk { position: relative; display: flex; align-items: center; gap: 6px; height: 56px; }
  /* Room for the ball at its widest, so nothing around it moves. */
  .stage { display: grid; flex: none; place-items: center; width: 56px; height: 56px; border-radius: 16px; background: var(--fill); }
  .face {
    display: block;
    width: 42px;
    height: 42px;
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

  /* Takes the least of the panel, and a little of what is over it to hold. */
  .panel-handle { position: relative; display: grid; place-items: center; height: 18px; margin: -8px 0 -2px; cursor: ns-resize; touch-action: none; }
  .panel-handle::before { content: ""; width: 36px; height: 4px; border-radius: 2px; background: var(--line-strong); transition: background-color 0.15s, width 0.15s; }
  .panel-handle::after { content: ""; position: absolute; inset: -10px 0 -2px; }
  .panel-handle:hover::before, .panel-handle:focus-visible::before { width: 48px; background: var(--text); }
  .panel .entries { flex: 1 0 auto; gap: 8px; max-height: 124px; padding: 12px 8px 8px 6px; mask-image: linear-gradient(transparent, #000 12px); scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; }
  /* Over who said it, until there is more than fits. */
  .panel .entries > :first-child { margin-top: auto; }
  .panel .entries[data-sized] { max-height: 45vh; }
  .panel .entry, .panel .entry.user { max-width: none; }
  .panel .entry.user { align-self: stretch; padding: 0; background: none; color: var(--body); }
  /* The answer comes first, and the last words are still there. */
  .panel:has(.change-row:not([hidden])) .entries:not([data-sized]) { max-height: 78px; }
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

  .notice { display: flex; align-items: center; gap: 2px; padding: 2px 6px 6px; color: var(--body); font-size: 13px; line-height: 18px; }
  .notice .icon-button { width: 34px; height: 34px; }

  .talk .icon-button { width: 40px; height: 40px; border-radius: 50%; background: var(--fill); }
  .talk .icon-button:hover, .talk .icon-button:focus-visible { background: var(--lift); }
  .talk .icon-button.end { background: #d92d3a; color: #fff; }
  .talk .icon-button.end:hover, .talk .icon-button.end:focus-visible { background: #b8202c; }

  /* How many bars are lit says the same as their colour. Green is for a
     conversation that runs: without one, a good connection is only bright. */
  .connection button { display: grid; place-items: center; width: 24px; height: 40px; margin: 0; padding: 0; border: 0; border-radius: 10px; background: none; color: var(--body); cursor: default; }
  .connection button:focus-visible { background: var(--fill); color: var(--text); }
  .connection [data-level="good"][data-live] { --bars: #61c554; }
  .connection [data-level="fair"] { --bars: #f5bf4f; }
  .connection :is([data-level="weak"], [data-level="lost"]) { --bars: #ff5f57; }
  .connection-sign { fill: none; stroke: var(--bars, currentColor); stroke-width: 3.6; stroke-linecap: round; }
  :is([data-level="none"], [data-level="lost"]) .connection-bar,
  [data-level="weak"] .connection-bar + .connection-bar,
  [data-level="fair"] .connection-bar + .connection-bar + .connection-bar { stroke: var(--line-strong); }
  .connection-cut { stroke-width: 2.4; }
  .connection button:not([data-level="lost"]) .connection-cut { display: none; }
  /* Over the row it is in, which is never wider than the panel. */
  .connection-tip, .mic-hint { position: absolute; z-index: 2; right: 0; bottom: calc(100% - 8px); width: max-content; max-width: min(240px, 100%); padding: 7px 11px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); box-shadow: var(--soft-shadow); color: var(--text); font: 13px/18px var(--font); text-align: left; }
  /* Its right edge is the microphone's, which its shadow would dim. It makes
     room for the connection's own text, and a finger has no keyboard. */
  .mic-hint { right: 46px; max-width: calc(100% - 46px); box-shadow: none; pointer-events: none; }
  .connection:has(.connection-tip:not([hidden])) ~ .mic-hint { visibility: hidden; }
  @media (hover: none) { .mic-hint { display: none; } }

  /* The change that waits for an answer: in the panel, or over the text box. */
  .change-row button { margin: 0; border: 0; color: inherit; font: inherit; cursor: pointer; }
  .change-open { display: flex; align-items: center; gap: 12px; width: 100%; padding: 6px; border-radius: 16px; background: none; text-align: left; }
  .change-open:hover:not(:disabled), .change-open:focus-visible { background: var(--fill); }
  .change-row .change-open:disabled { cursor: default; }
  .change-look { position: relative; flex: none; }
  .change-look:not(:has(.change-picture:not([hidden]))) { min-width: 24px; min-height: 24px; }
  .change-look:not(:has(> :not([hidden]))) { display: none; }
  .change-picture { position: relative; display: block; width: 64px; height: 48px; overflow: hidden; border-radius: 10px; background: var(--fill); }
  .change-picture img { position: absolute; max-width: none; transition: opacity 0.2s; }
  .change-picture img:not([src]) { display: none; }
  .change-picture[data-old] img { opacity: 0.4; }
  .change-badge { position: absolute; right: -7px; bottom: -7px; display: grid; place-items: center; width: 22px; height: 22px; border: 2px solid var(--surface); border-radius: 50%; background: var(--sent); color: #fff; animation: badge-in 0.3s cubic-bezier(0.2, 1.4, 0.4, 1); }
  .change-row[data-status="discarded"] .change-badge { background: var(--danger); }
  .change-badge svg { stroke-width: 3.5; }
  @keyframes badge-in { from { opacity: 0; transform: scale(0.2); } }
  .change-words { display: grid; flex: 1; gap: 1px; min-width: 0; }
  .change-title { display: -webkit-box; overflow: hidden; font-weight: 600; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .change-note { color: var(--muted); font-size: 13px; line-height: 18px; }
  .change-note[data-error] { color: var(--danger); }
  .change-answers { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
  .change-answers button { padding: 10px 0; border-radius: 14px; background: var(--fill); font-weight: 600; }
  .change-answers button:hover, .change-answers button:focus-visible { background: var(--lift); }
  .change-answers .send { background: var(--text); color: var(--surface); }
  .change-answers .send:hover, .change-answers .send:focus-visible { background: var(--text); opacity: 0.86; }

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
    overflow: hidden;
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
    --specify-radius: 10px;
    width: min(760px, 100vw);
  }
  .change-body { flex: 1; min-height: 0; padding: 20px; overflow-y: auto; overscroll-behavior: contain; }
  .change-foot { display: flex; flex: none; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--line); }
  .change-buttons { display: flex; gap: 8px; }
  .change-error { flex: 1; min-width: 200px; color: var(--danger); font-size: 13px; }
  .button { margin: 0; padding: 8px 16px; border: 1px solid var(--line); border-radius: 12px; background: none; color: var(--text); font: 500 14px/20px var(--font); cursor: pointer; }
  .button:hover, .button:focus-visible { border-color: var(--line-strong); background: var(--fill); }
  .button.primary { border-color: transparent; background: var(--accent); color: var(--on-accent); }
  .button.primary:hover { filter: brightness(0.94); }
  .button.primary:focus-visible { filter: brightness(0.84); }

  ${COMPARE_CARD_CSS}

  .picker, .past-row { margin: 0; border: 0; border-radius: 12px; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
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
  .entry.user { align-self: flex-end; max-width: 84%; padding: 8px 13px; border-radius: 15px; background: var(--fill); }
  .entry.note { max-width: none; color: var(--muted); font-size: 13px; text-align: center; }
  .log-foot { flex: none; padding: 12px; border-top: 1px solid var(--line); }
  .composer { display: flex; gap: 8px; }
  .log-change:has(> :not([hidden])) { margin-bottom: 12px; }

  .colour-box { position: absolute; top: 0; left: 0; color: var(--text); font: 12px/18px var(--font); pointer-events: auto; }
  .colour-editor, .colour-dots { display: flex; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); }
  .colour-editor { align-items: flex-end; gap: 2px; padding: 8px 4px 8px 10px; border-radius: 14px; }
  .colour-dots { align-items: center; margin: 0; padding: 5px; border-radius: 16px; cursor: pointer; }
  .colour-dots:hover, .colour-dots:focus-visible { border-color: var(--line-strong); }
  .colour-dot { width: 18px; height: 18px; border: 1px solid rgba(0, 0, 0, 0.16); border-radius: 50%; box-shadow: 0 0 0 2px var(--surface); }
  .colour-dot + .colour-dot { margin-left: -5px; }
  .colour-rows { display: grid; gap: 4px; }
  .colour-row { display: flex; align-items: center; gap: 6px; }
  .colour-name { width: 76px; color: var(--muted); }
  .colour-swatch { width: 22px; height: 22px; margin: 0; padding: 0; border: 1px solid var(--line-strong); border-radius: 7px; background: none; overflow: hidden; cursor: pointer; appearance: none; }
  .colour-swatch::-webkit-color-swatch-wrapper { padding: 0; }
  .colour-swatch::-webkit-color-swatch { border: 0; }
  .colour-swatch::-moz-color-swatch { border: 0; }
  .colour-swatch:focus-visible { border-color: var(--text); }
  .colour-code { width: 68px; height: 24px; margin: 0; padding: 0 5px; border: 1px solid var(--line); border-radius: 7px; background: var(--surface); color: var(--text); font: 12px/1 var(--font); font-variant-numeric: tabular-nums; }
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
    border-radius: 12px;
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
    border-radius: 12px;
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
  /* It scrolls, by a pixel, so that a wheel at the end of the copy stops here:
     the page behind would scroll on. Safari only stops it at a box with
     somewhere to go. */
  .view-stage { position: relative; overflow: hidden scroll; overscroll-behavior: contain; scrollbar-width: none; }
  .view-stage::-webkit-scrollbar { display: none; }
  .view-stage::after { content: ""; display: block; height: 1px; }
  .view-frame { display: block; border: 0; background: #fff; transform-origin: 0 0; }
  .view-layer { position: absolute; inset: 0; overflow: hidden; visibility: hidden; pointer-events: none; }
  /* Nothing to see: the page under it shows where it is. */
  .view-scroll { position: absolute; inset: 0; overflow: hidden scroll; overscroll-behavior: contain; scrollbar-width: none; visibility: hidden; }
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
    border: 3px solid ${ASSISTANT_INK};
    border-top: 0;
    pointer-events: none;
  }
  .view[data-spectating] .view-layer { visibility: visible; }
  .view[data-spectating] .view-scroll { visibility: visible; }
  .view[data-spectating] .view-bar {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    height: ${SPECTATOR_BAR}px;
    padding: 0 6px 0 14px;
    ${place.bar}
    background: var(--surface);
    color: var(--text);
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
    background: var(--blue);
    vertical-align: 1px;
    animation: saying 1s ease-in-out infinite alternate;
  }
  .view-summary { flex: 1; color: var(--body); min-width: 0; padding-right: 4px; overflow: hidden; font-variant-numeric: tabular-nums; text-overflow: ellipsis; white-space: nowrap; }
  .view-button { display: flex; flex: none; align-items: center; gap: 6px; height: 28px; margin: 0; padding: 0 11px 0 9px; border: 0; border-radius: 9px; background: var(--fill); color: inherit; font: 600 13px/18px var(--font); cursor: pointer; }
  .view-button:hover, .view-button:focus-visible { background: var(--lift); }

  :host([data-theme="dark"]) .view[data-spectating]::after { border-color: ${ASSISTANT_INK_DARK}; }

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

  @media (max-width: 480px) {
    .dock { ${place.phoneDock} }
    .talk .icon-button { width: 36px; height: 36px; }
    .talk { gap: 4px; }
    /* Into the gaps, or a phone 360 wide would cut off the assistant's name. */
    .connection { margin: 0 -3px; }
    .connection button { height: 36px; }
    /* The whole row, or its one line would break. */
    .mic-hint { right: 0; max-width: 100%; }
    /* Smaller text makes iOS zoom into the page on focus. */
    .field { font-size: 16px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .live::after, .panel, .change-badge { animation: none; }
    .sheet, .sheet.closing, .sheet-backdrop, .sheet-backdrop.closing { animation-duration: 1ms; }
    .view[data-spectating], .view-title::before { animation: none; }
  }
`;
}
