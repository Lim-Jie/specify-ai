import { DEFAULT_WIDGET_COLOR, inkOn } from "@workspace/widget-core";

import { COMPARE_CARD_CSS } from "./compare-card.js";
import { CONTRAST_FILTER } from "./corners.js";
import { PICTURE_VIEWER_CSS } from "./picture-viewer.js";
import { FLAG_CSS } from "./flag.js";

// Theming surface: a customer overrides any of these on the `[data-specify-widget]`
// host. Rules in the page's stylesheet win over `:host`, so these are defaults.
export const THEME_DEFAULTS = {
  "--specify-accent": DEFAULT_WIDGET_COLOR,
  "--specify-on-accent": inkOn(DEFAULT_WIDGET_COLOR),
  "--specify-background": "#ffffff",
  "--specify-foreground": "#18181b",
  "--specify-radius": "0px",
  "--specify-font-family":
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  "--specify-z-index": "2147483647",
};

const themeDeclarations = Object.entries(THEME_DEFAULTS)
  .map(([name, value]) => `${name}: ${value};`)
  .join("\n    ");

// `all: initial` stops inherited page styles (fonts, colors, line height) from
// crossing the shadow boundary; custom properties are not reset by `all`.
// The host has no children of its own, so a page rule such as
// `div:empty { display: none }` matches it: only `!important` here wins.
export const WIDGET_CSS = `
  :host {
    all: initial;
    display: contents !important;
    ${themeDeclarations}
    /* From the two theme colours, so a dark theme needs nothing more. */
    --line: color-mix(in srgb, var(--specify-foreground) 12%, var(--specify-background));
    --line-strong: color-mix(in srgb, var(--specify-foreground) 40%, var(--specify-background));
    --muted: color-mix(in srgb, var(--specify-foreground) 64%, var(--specify-background));
    --fill: color-mix(in srgb, var(--specify-foreground) 5%, var(--specify-background));
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    --viewer-font: var(--specify-font-family);
  }

  :host([data-theme="dark"]) {
    --specify-background: #18181b;
    --specify-foreground: #f4f4f5;
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    color-scheme: dark;
  }

  /* No ring on focus: each control changes its border or fill instead. Where
     the system forces its own colours, the transparent line is drawn. */
  :focus-visible {
    outline: 2px solid transparent;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  .stack {
    position: fixed;
    z-index: var(--specify-z-index);
    display: flex;
    gap: 8px;
    font-family: var(--specify-font-family);
    color: var(--specify-foreground);
    pointer-events: auto;
  }

  .toolbar {
    position: relative;
    display: flex;
    width: 40px;
    height: 40px;
    border-radius: var(--specify-radius);
    background-color: var(--specify-accent);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    animation: specify-button-pop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    transition:
      height 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      transform 0.16s ease;
  }

  .toolbar[data-state="expanded"] {
    height: 112px;
  }

  .toolbar[data-controls="4"][data-state="expanded"] {
    height: 148px;
  }

  .toolbar[data-state="collapsed"]:hover {
    transform: scale(1.05);
  }

  /* A class that sets display would otherwise beat the UA rule for hidden. */
  [hidden] {
    display: none !important;
  }

  .button {
    all: initial;
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--specify-radius);
    color: var(--specify-on-accent);
    cursor: pointer;
    transition:
      opacity 150ms ease,
      transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .button[data-visible="false"] {
    opacity: 0;
    pointer-events: none;
    transform: scale(0.72);
  }

  .button:focus-visible {
    background-color: rgba(0, 0, 0, 0.25);
  }

  .button svg,
  .control svg {
    display: block;
  }

  .controls {
    position: absolute;
    inset: 4px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    transition:
      opacity 150ms ease,
      transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
      filter 220ms ease;
  }

  .controls[data-visible="false"] {
    opacity: 0;
    pointer-events: none;
    filter: blur(6px);
    transform: scale(0.72) translateY(6px);
  }

  .control {
    all: initial;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: var(--specify-radius);
    background-color: rgba(255, 255, 255, 0.15);
    color: var(--specify-on-accent);
    cursor: pointer;
    transition: background-color 0.15s ease;
  }

  .control:hover {
    background-color: rgba(255, 255, 255, 0.3);
  }

  .control-pressed {
    background-color: rgba(0, 0, 0, 0.25);
  }

  .control:focus-visible {
    background-color: rgba(0, 0, 0, 0.35);
  }

  /* The page around an element, with the element cut out by script. */
  .shade {
    position: fixed;
    inset: 0;
    z-index: calc(var(--specify-z-index) - 1);
    background-color: rgba(9, 9, 11, 0.55);
    pointer-events: none;
    /* Held back a moment, so a pointer on its way past a pin flashes nothing. */
    animation: specify-fade-in 0.16s ease-out 0.07s backwards;
  }
  .shade-blurred {
    -webkit-backdrop-filter: blur(5px);
    backdrop-filter: blur(5px);
  }

  .overlay, .shade-frame {
    position: fixed;
    z-index: calc(var(--specify-z-index) - 2);
    pointer-events: none;
  }
  .shade-frame { z-index: calc(var(--specify-z-index) - 1); }
  /* The corners move over to the next element under the pointer. */
  .overlay {
    transition: all 0.18s cubic-bezier(0.2, 1.3, 0.4, 1);
  }
  .corner {
    position: absolute;
    top: -9px;
    left: -9px;
    width: 16px;
    height: 16px;
    clip-path: polygon(0 0, 100% 0, 100% 3px, 3px 3px, 3px 100%, 0 100%);
    -webkit-backdrop-filter: ${CONTRAST_FILTER};
    backdrop-filter: ${CONTRAST_FILTER};
  }
  .corner:nth-child(even) { right: -9px; left: auto; transform: scaleX(-1); }
  .corner:nth-child(n + 3) { top: auto; bottom: -9px; transform: scaleY(-1); }
  .corner:nth-child(4) { transform: scale(-1); }
  @supports not ((backdrop-filter: invert(1)) or (-webkit-backdrop-filter: invert(1))) {
    .corner { background-color: var(--specify-accent); }
  }

  /* No transition: the rectangle tracks the pointer while dragging. */
  .area {
    position: fixed;
    z-index: calc(var(--specify-z-index) - 2);
    box-sizing: border-box;
    border-radius: var(--specify-radius);
    pointer-events: none;
  }
  .area::before {
    content: "";
    position: absolute;
    inset: 0;
    clip-path: polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, 2px 2px, calc(100% - 2px) 2px, calc(100% - 2px) calc(100% - 2px), 2px calc(100% - 2px), 2px 2px);
    -webkit-backdrop-filter: ${CONTRAST_FILTER};
    backdrop-filter: ${CONTRAST_FILTER};
  }

  /* Above the rectangles, below the toolbar and popovers. Placed by script. */
  .hint {
    position: fixed;
    z-index: calc(var(--specify-z-index) - 1);
    max-width: 240px;
    padding: 6px 8px;
    border-radius: var(--specify-radius);
    background: var(--specify-background);
    color: var(--specify-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.3 var(--specify-font-family);
    pointer-events: none;
  }

  ${FLAG_CSS}
  .pins .pin { --pin-font: var(--specify-font-family); z-index: calc(var(--specify-z-index) - 1); }

  .popover {
    position: fixed;
    top: 0;
    left: 0;
    z-index: var(--specify-z-index);
    width: 320px;
    padding: 16px;
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 14px/1.4 var(--specify-font-family);
    pointer-events: auto;
  }

  .popover.fading {
    animation: specify-popover-fadeout 200ms ease-in forwards;
  }

  .popover-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .popover-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .status-dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .status-name {
    flex: none;
    color: var(--specify-foreground);
    font-size: 12px;
  }

  .status-name:empty {
    display: none;
  }

  .reviewer {
    overflow: hidden;
    color: var(--muted);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .icon-action {
    all: initial;
    display: flex;
    padding: 4px;
    border-radius: var(--specify-radius);
    color: var(--muted);
    cursor: pointer;
  }

  .icon-action:hover,
  .icon-action:focus-visible {
    background-color: var(--fill);
    color: var(--specify-foreground);
  }

  .thread{border-top:1px solid var(--fill);margin-top:10px;padding-top:10px}.thread ul{margin:0 0 8px;padding:0;list-style:none}.thread li{margin-bottom:6px;overflow-wrap:anywhere;white-space:pre-wrap}.thread b{display:block}.thread p{color:var(--muted);font-size:12px}

  .comment {
    margin: 0 0 10px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .textarea {
    all: initial;
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 80px;
    padding: 8px;
    border: 1px solid color-mix(in srgb, var(--specify-foreground) 18%, var(--specify-background));
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    font: 14px/1.4 var(--specify-font-family);
    resize: vertical;
    white-space: pre-wrap;
  }

  .textarea:focus {
    border-color: var(--line-strong);
  }

  .textarea::placeholder {
    color: var(--muted);
  }

  .recording-included {
    margin: 8px 0 0;
    color: var(--muted);
    font-size: 12px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 8px;
  }

  .actions-start {
    justify-content: flex-start;
  }

  .action {
    all: initial;
    padding: 6px 14px;
    border-radius: var(--specify-radius);
    font: 500 13px/1.4 var(--specify-font-family);
    cursor: pointer;
    transition: opacity 0.15s ease;
  }

  .action:focus-visible {
    text-decoration: underline;
  }

  .action:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .action-primary {
    background-color: var(--specify-accent);
    color: var(--specify-on-accent);
  }

  .action-secondary {
    background-color: transparent;
    color: var(--muted);
  }

  .action-danger {
    background-color: #dc2626;
    color: #fff;
  }

  .action-destructive {
    color: #dc2626;
  }

  .error-message {
    margin: 0 0 8px;
    color: #dc2626;
    font-size: 13px;
  }

  /* The narrated Recording flow, beside the toolbar. */
  .card {
    width: 300px;
    padding: 14px;
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 14px/1.4 var(--specify-font-family);
    pointer-events: auto;
  }

  /* Stands in the toolbar's place while a narrated Recording runs. */
  .pill {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 40px;
    padding: 10px 4px 4px;
    box-sizing: border-box;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    box-shadow: var(--shadow);
    font: 500 11px/1 var(--specify-font-family);
    font-variant-numeric: tabular-nums;
  }

  .pill-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: #ef4444;
    animation: specify-recording-pulse 1.4s ease-in-out infinite;
  }

  /* Beside the pill in the last seconds, in a warning colour. */
  .pill-time-left {
    padding: 6px 8px;
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: #b45309;
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.3 var(--specify-font-family);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* A passing line, such as the voice recorded again after a page load. */
  .pill-time-left.is-notice {
    color: var(--specify-foreground);
  }

  .pill-stop {
    margin-left: 0;
    color: var(--specify-foreground);
    cursor: pointer;
  }

  /* Widens to hold "Discard?" while it asks. */
  .pill-discard {
    margin-left: 0;
    width: auto;
    min-width: 32px;
    color: var(--specify-foreground);
    font: 500 11px/1 var(--specify-font-family);
    white-space: nowrap;
    cursor: pointer;
  }

  .pill-stop:focus-visible,
  .pill-discard:focus-visible {
    background-color: var(--line);
  }

  /* Read by a screen reader, never seen. */
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  @keyframes specify-recording-pulse {
    50% { opacity: 0.35; }
  }

  @media (prefers-reduced-motion: reduce) {
    .pill-dot {
      animation: none;
    }
  }

  /* Translated labels may not fit on one row. */
  .card .actions {
    flex-wrap: wrap;
  }

  .card-title {
    margin: 0 0 6px;
    font-weight: 600;
  }

  .card-text {
    margin: 0 0 10px;
    color: var(--muted);
    font-size: 13px;
  }

  .card-note {
    min-height: 64px;
    margin-bottom: 10px;
  }

  .card-note:disabled {
    opacity: 0.6;
  }

  .card-progress {
    height: 4px;
    margin-bottom: 6px;
    overflow: hidden;
    background-color: var(--line);
  }

  .card-progress-fill {
    width: 0;
    height: 100%;
    background-color: var(--specify-accent);
    transition: width 0.2s ease-out;
  }

  .card-progress-text {
    font-variant-numeric: tabular-nums;
  }

  @media (prefers-reduced-motion: reduce) {
    .card-progress-fill {
      transition: none;
    }
  }

  .list-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--specify-z-index);
    background-color: rgba(0, 0, 0, 0.24);
    animation: specify-fade-in 0.2s ease-out;
  }

  .list-backdrop.closing {
    animation: specify-fade-out 200ms ease-in forwards;
  }

  .list {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: var(--specify-z-index);
    display: flex;
    flex-direction: column;
    width: min(760px, 100vw);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    font: 14px/20px var(--specify-font-family);
    outline: none;
    animation: 0.26s cubic-bezier(0.32, 0.72, 0, 1);
  }

  .list[data-from="right"] {
    right: 0;
    border-left: 1px solid var(--line);
    animation-name: specify-list-enter-right;
  }

  .list[data-from="left"] {
    left: 0;
    border-right: 1px solid var(--line);
    animation-name: specify-list-enter-left;
  }

  .list.closing {
    animation: 200ms ease-in forwards;
  }

  .list.closing[data-from="right"] {
    animation-name: specify-list-exit-right;
  }

  .list.closing[data-from="left"] {
    animation-name: specify-list-exit-left;
  }

  .list-header {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    padding: 12px 12px 12px 20px;
    border-bottom: 1px solid var(--line);
  }

  .list-title {
    flex: 1;
    font-weight: 600;
  }

  .list-button {
    all: initial;
    box-sizing: border-box;
    padding: 5px 10px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    color: var(--specify-foreground);
    font: 500 13px/18px var(--specify-font-family);
    cursor: pointer;
  }

  .list-button:hover,
  .list-button:focus-visible {
    border-color: var(--line-strong);
    background-color: var(--fill);
  }

  .list-button:disabled {
    border-color: var(--line);
    background-color: transparent;
    color: var(--line-strong);
    cursor: default;
  }

  .timeline {
    flex: 1 1 auto;
    margin: 0;
    padding: 20px 20px 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
  }

  .timeline-entry {
    position: relative;
    padding: 0 0 24px 24px;
  }

  /* The line runs from one dot to the next, and stops at the last. */
  .timeline-entry::before {
    content: "";
    position: absolute;
    top: 14px;
    bottom: -5px;
    left: 4px;
    width: 1px;
    background-color: var(--line);
  }

  .timeline-entry:last-child::before {
    display: none;
  }

  .timeline-entry .status-dot {
    position: absolute;
    top: 5px;
    left: 0;
    width: 9px;
    height: 9px;
  }

  .timeline-when {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
    color: var(--muted);
    font-size: 12px;
    line-height: 18px;
  }

  .timeline-when time {
    flex: none;
    font-variant-numeric: tabular-nums;
  }

  .timeline-page {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ${COMPARE_CARD_CSS}

  .list-empty {
    flex: 1;
    margin: 0;
    padding: 40px 20px;
    color: var(--muted);
    text-align: center;
  }

  .list-pager {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border-top: 1px solid var(--line);
  }

  .list-range {
    flex: 1;
    color: var(--muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  ${PICTURE_VIEWER_CSS}

  .list-footer {
    flex: none;
    padding: 6px 14px;
    border-top: 1px solid var(--line);
    font-size: 11px;
    text-align: center;
  }

  .list-footer a {
    color: var(--muted);
    text-decoration: none;
  }

  .list-footer a:hover,
  .list-footer a:focus-visible {
    text-decoration: underline;
  }

  .tooltip {
    position: absolute;
    top: 50%;
    width: max-content;
    max-width: 180px;
    padding: 6px 8px;
    border-radius: var(--specify-radius);
    background: var(--specify-background);
    color: var(--specify-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.2 var(--specify-font-family);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 130ms ease,
      transform 130ms ease,
      visibility 130ms ease;
    transition-delay: 650ms;
  }

  .tooltip[data-side="left"] {
    right: calc(100% + 10px);
    transform: translate(4px, -50%) scale(0.96);
  }

  .tooltip[data-side="right"] {
    left: calc(100% + 10px);
    transform: translate(-4px, -50%) scale(0.96);
  }

  .button:hover .tooltip,
  .button:focus-visible .tooltip,
  .control:hover .tooltip,
  .control:focus-visible .tooltip {
    opacity: 1;
    visibility: visible;
    transform: translate(0, -50%) scale(1);
  }

  @keyframes specify-button-pop {
    from { transform: scale(0.6); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }

  @keyframes specify-fade-in {
    from { opacity: 0; }
  }

  @keyframes specify-fade-out {
    to { opacity: 0; }
  }

  @keyframes specify-list-enter-right {
    from { transform: translateX(100%); }
  }

  @keyframes specify-list-enter-left {
    from { transform: translateX(-100%); }
  }

  @keyframes specify-list-exit-right {
    to { transform: translateX(100%); }
  }

  @keyframes specify-list-exit-left {
    to { transform: translateX(-100%); }
  }

  @keyframes specify-popover-fadeout {
    from { transform: translateY(0); opacity: 1; }
    to { transform: translateY(8px); opacity: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .toolbar,
    .button,
    .controls,
    .overlay,
    .shade,
    .popover.fading,
    .tooltip {
      animation: none;
      transition-duration: 1ms;
    }

    /* The list's exit animation is timed, so it is shortened rather than removed. */
    .list,
    .list.closing,
    .list-backdrop,
    .list-backdrop.closing {
      animation-duration: 1ms;
    }
  }
`;

/**
 * The `color` option as a `:host` rule rather than an inline style, so a page
 * stylesheet that sets `--specify-accent` on the host still wins over it.
 */
export function accentRule(color: string) {
  // The value lands in a stylesheet: a `;` or a brace would escape the declaration.
  return /[;{}]/.test(color)
    ? ""
    : `:host { --specify-accent: ${color}; --specify-on-accent: ${inkOn(color)}; }`;
}
