import { DEFAULT_WIDGET_COLOR } from "@fasterfixes/core";

import { CONTRAST_FILTER } from "./corners.js";
import { PICTURE_VIEWER_CSS } from "./picture-viewer.js";
import { PIN_DOT_SIZE, PIN_HEIGHT } from "./pin-placement.js";

// Theming surface: a customer overrides any of these on the `[data-ff-widget]`
// host. Rules in the page's stylesheet win over `:host`, so these are defaults.
export const THEME_DEFAULTS = {
  "--ff-accent": DEFAULT_WIDGET_COLOR,
  "--ff-background": "#ffffff",
  "--ff-foreground": "#18181b",
  "--ff-radius": "0px",
  "--ff-font-family":
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  "--ff-z-index": "2147483647",
};

const themeDeclarations = Object.entries(THEME_DEFAULTS)
  .map(([name, value]) => `${name}: ${value};`)
  .join("\n    ");

// `all: initial` stops inherited page styles (fonts, colors, line height) from
// crossing the shadow boundary; custom properties are not reset by `all`.
export const WIDGET_CSS = `
  :host {
    all: initial;
    display: contents;
    ${themeDeclarations}
    /* From the two theme colours, so a dark theme needs nothing more. */
    --line: color-mix(in srgb, var(--ff-foreground) 12%, var(--ff-background));
    --line-strong: color-mix(in srgb, var(--ff-foreground) 40%, var(--ff-background));
    --muted: color-mix(in srgb, var(--ff-foreground) 64%, var(--ff-background));
    --fill: color-mix(in srgb, var(--ff-foreground) 5%, var(--ff-background));
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    --viewer-font: var(--ff-font-family);
  }

  :host([data-theme="dark"]) {
    --ff-background: #18181b;
    --ff-foreground: #f4f4f5;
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
    z-index: var(--ff-z-index);
    display: flex;
    gap: 8px;
    font-family: var(--ff-font-family);
    color: var(--ff-foreground);
    pointer-events: auto;
  }

  .toolbar {
    position: relative;
    display: flex;
    width: 40px;
    height: 40px;
    border-radius: var(--ff-radius);
    background-color: var(--ff-accent);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    animation: ff-button-pop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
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
    border-radius: var(--ff-radius);
    color: #fff;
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
    border-radius: var(--ff-radius);
    background-color: rgba(255, 255, 255, 0.15);
    color: #fff;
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

  /* The page around a Selection, with the Selection cut out by script. */
  .shade {
    position: fixed;
    inset: 0;
    z-index: calc(var(--ff-z-index) - 1);
    background-color: rgba(9, 9, 11, 0.55);
    -webkit-backdrop-filter: blur(5px);
    backdrop-filter: blur(5px);
    pointer-events: none;
    animation: ff-fade-in 0.18s ease-out;
  }

  .overlay, .highlight, .shade-frame {
    position: fixed;
    z-index: calc(var(--ff-z-index) - 2);
    pointer-events: none;
  }
  .shade-frame { z-index: calc(var(--ff-z-index) - 1); }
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
    .corner { background-color: var(--ff-accent); }
  }

  /* No transition: the rectangle tracks the pointer while dragging. */
  .area {
    position: fixed;
    z-index: calc(var(--ff-z-index) - 2);
    box-sizing: border-box;
    border-radius: var(--ff-radius);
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
    z-index: calc(var(--ff-z-index) - 1);
    max-width: 240px;
    padding: 6px 8px;
    border-radius: var(--ff-radius);
    background: var(--ff-background);
    color: var(--ff-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.3 var(--ff-font-family);
    pointer-events: none;
  }

  /* Positioned at the anchor: the translate puts the dot's centre on it. */
  .pin {
    all: initial;
    position: absolute;
    z-index: calc(var(--ff-z-index) - 1);
    display: flex;
    align-items: center;
    gap: 6px;
    box-sizing: border-box;
    height: ${PIN_HEIGHT}px;
    font-family: var(--ff-font-family);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    color: var(--ff-foreground);
    cursor: pointer;
    pointer-events: auto;
    transform: translate(-${PIN_DOT_SIZE / 2}px, -50%);
  }

  .pin[data-ff-pin-side="left"] {
    flex-direction: row-reverse;
    transform: translate(calc(-100% + ${PIN_DOT_SIZE / 2}px), -50%);
  }

  .pin:focus-visible .pin-label {
    border-color: var(--ff-pin-color);
  }

  .pin-dot {
    position: relative;
    flex: none;
    width: ${PIN_DOT_SIZE}px;
    height: ${PIN_DOT_SIZE}px;
    border: 2px solid #fff;
    border-radius: 50%;
    background-color: var(--ff-pin-color);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  }

  .pin-dot::after {
    content: "";
    position: absolute;
    inset: -2px;
    border: 2px solid var(--ff-pin-color);
    border-radius: 50%;
    animation: ff-pin-pulse 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
  }

  .pin-label {
    display: flex;
    align-items: center;
    height: ${PIN_HEIGHT}px;
    padding: 0 8px;
    border: 1px solid color-mix(in srgb, var(--ff-pin-color) 60%, transparent);
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    box-shadow: var(--shadow);
    white-space: nowrap;
  }

  .pin-number {
    color: var(--ff-pin-color);
    font-variant-numeric: tabular-nums;
  }

  .pin-excerpt {
    max-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
    /* Room for the tails of letters, which the overflow would cut. */
    line-height: 1.5;
    opacity: 0;
    transition: max-width 0.2s ease, margin-left 0.2s ease, opacity 0.2s ease;
  }

  .pin:hover .pin-excerpt,
  .pin:focus-visible .pin-excerpt,
  .pin-active .pin-excerpt {
    max-width: 240px;
    margin-left: 6px;
    opacity: 1;
  }

  .pin-active .pin-label {
    border-color: var(--ff-pin-color);
  }

  @keyframes ff-pin-pulse {
    75%, 100% { transform: scale(2.4); opacity: 0; }
  }

  .popover {
    position: fixed;
    top: 0;
    left: 0;
    z-index: var(--ff-z-index);
    width: 320px;
    padding: 16px;
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 14px/1.4 var(--ff-font-family);
    pointer-events: auto;
  }

  .popover.fading {
    animation: ff-popover-fadeout 200ms ease-in forwards;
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
    border-radius: var(--ff-radius);
    color: var(--muted);
    cursor: pointer;
  }

  .icon-action:hover,
  .icon-action:focus-visible {
    background-color: var(--fill);
    color: var(--ff-foreground);
  }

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
    border: 1px solid color-mix(in srgb, var(--ff-foreground) 18%, var(--ff-background));
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    font: 14px/1.4 var(--ff-font-family);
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
    border-radius: var(--ff-radius);
    font: 500 13px/1.4 var(--ff-font-family);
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
    background-color: var(--ff-accent);
    color: #fff;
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
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 14px/1.4 var(--ff-font-family);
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
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    box-shadow: var(--shadow);
    font: 500 11px/1 var(--ff-font-family);
    font-variant-numeric: tabular-nums;
  }

  .pill-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: #ef4444;
    animation: ff-recording-pulse 1.4s ease-in-out infinite;
  }

  /* Beside the pill in the last seconds, in a warning colour. */
  .pill-time-left {
    padding: 6px 8px;
    border-radius: var(--ff-radius);
    background-color: var(--ff-background);
    color: #b45309;
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.3 var(--ff-font-family);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* A passing line, such as the voice recorded again after a page load. */
  .pill-time-left.is-notice {
    color: var(--ff-foreground);
  }

  .pill-stop {
    margin-left: 0;
    color: var(--ff-foreground);
    cursor: pointer;
  }

  /* Widens to hold "Discard?" while it asks. */
  .pill-discard {
    margin-left: 0;
    width: auto;
    min-width: 32px;
    color: var(--ff-foreground);
    font: 500 11px/1 var(--ff-font-family);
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

  @keyframes ff-recording-pulse {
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
    background-color: var(--ff-accent);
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
    z-index: var(--ff-z-index);
    background-color: rgba(0, 0, 0, 0.24);
    animation: ff-fade-in 0.2s ease-out;
  }

  .list-backdrop.closing {
    animation: ff-fade-out 200ms ease-in forwards;
  }

  .list {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: var(--ff-z-index);
    display: flex;
    flex-direction: column;
    width: min(760px, 100vw);
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    font: 14px/20px var(--ff-font-family);
    outline: none;
    animation: 0.26s cubic-bezier(0.32, 0.72, 0, 1);
  }

  .list[data-from="right"] {
    right: 0;
    border-left: 1px solid var(--line);
    animation-name: ff-list-enter-right;
  }

  .list[data-from="left"] {
    left: 0;
    border-right: 1px solid var(--line);
    animation-name: ff-list-enter-left;
  }

  .list.closing {
    animation: 200ms ease-in forwards;
  }

  .list.closing[data-from="right"] {
    animation-name: ff-list-exit-right;
  }

  .list.closing[data-from="left"] {
    animation-name: ff-list-exit-left;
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
    border-radius: var(--ff-radius);
    color: var(--ff-foreground);
    font: 500 13px/18px var(--ff-font-family);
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

  /* Two by two under two names: before and after, the picture and the words. */
  .compare {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    border: 1px solid var(--line);
    border-radius: var(--ff-radius);
    background-color: var(--line);
  }

  .compare-head {
    background-color: var(--ff-background);
    padding: 8px 14px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
  }

  .compare-picture,
  .compare-none {
    all: initial;
    position: relative;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    background-color: var(--fill);
  }

  .compare-picture {
    cursor: zoom-in;
  }

  .compare-picture img {
    position: absolute;
    max-width: none;
    transition: opacity 0.15s ease;
  }

  .compare-picture:hover img,
  .compare-picture:focus-visible img {
    opacity: 0.86;
  }

  .compare-none {
    display: grid;
    place-items: center;
    color: var(--line-strong);
    font: 13px/18px var(--ff-font-family);
  }

  .compare[data-bare] .compare-none {
    aspect-ratio: auto;
    padding: 14px;
  }

  .compare-text {
    all: initial;
    box-sizing: border-box;
    display: block;
    padding: 12px 14px 14px;
    background-color: var(--ff-background);
    color: var(--ff-foreground);
    font: 14px/20px var(--ff-font-family);
    overflow-wrap: anywhere;
  }

  .list-item {
    cursor: pointer;
  }

  .list-item:hover,
  .list-item:focus-visible {
    background-color: var(--fill);
  }

  .list-item-title {
    display: block;
    font-weight: 600;
  }

  .compare-description {
    display: block;
    color: var(--muted);
    font-size: 13px;
    white-space: pre-line;
  }

  .list-item-title + .compare-description {
    margin-top: 4px;
  }

  .compare-values {
    display: grid;
    gap: 3px;
    font-size: 12px;
    line-height: 18px;
    font-variant-numeric: tabular-nums;
  }

  * + .compare-values {
    margin-top: 10px;
  }

  .compare-value-name {
    color: var(--muted);
  }

  /* The swatch stays with its code. */
  .compare-colour {
    white-space: nowrap;
  }

  .swatch {
    display: inline-block;
    width: 11px;
    height: 11px;
    margin-right: 4px;
    border: 1px solid rgba(0, 0, 0, 0.15);
    vertical-align: -1px;
  }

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
    border-radius: var(--ff-radius);
    background: var(--ff-background);
    color: var(--ff-foreground);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    font: 500 12px/1.2 var(--ff-font-family);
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

  @keyframes ff-button-pop {
    from { transform: scale(0.6); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }

  @keyframes ff-fade-in {
    from { opacity: 0; }
  }

  @keyframes ff-fade-out {
    to { opacity: 0; }
  }

  @keyframes ff-list-enter-right {
    from { transform: translateX(100%); }
  }

  @keyframes ff-list-enter-left {
    from { transform: translateX(-100%); }
  }

  @keyframes ff-list-exit-right {
    to { transform: translateX(100%); }
  }

  @keyframes ff-list-exit-left {
    to { transform: translateX(-100%); }
  }

  @keyframes ff-popover-fadeout {
    from { transform: translateY(0); opacity: 1; }
    to { transform: translateY(8px); opacity: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .toolbar,
    .button,
    .controls,
    .overlay,
    .pin-excerpt,
    .popover.fading,
    .tooltip {
      animation: none;
      transition-duration: 1ms;
    }

    /* Without its animation the pulse ring would sit still around the dot. */
    .pin-dot::after {
      display: none;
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
 * stylesheet that sets `--ff-accent` on the host still wins over it.
 */
export function accentRule(color: string) {
  // The value lands in a stylesheet: a `;` or a brace would escape the declaration.
  return /[;{}]/.test(color) ? "" : `:host { --ff-accent: ${color}; }`;
}
