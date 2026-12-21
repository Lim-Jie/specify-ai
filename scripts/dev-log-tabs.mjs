// Shows each server's log on a tab of its own, for `pnpm dev:all`. Turbo's own
// tabs exit before a slow server has closed, which leaves the voice agent running.
import { emitKeypressEvents } from "node:readline";

const KEPT_LINES = 5_000;
const REDRAW_MS = 40;
/** The tab bar and the line of keys. */
const BAR_ROWS = 2;

const RESET = "\x1b[0m";
const RED = "\x1b[31m";
const DIM = "\x1b[2m";
const INVERSE = "\x1b[7m";
const CLEAR_TO_EDGE = "\x1b[K";
// The second screen, so what the terminal showed before comes back at the end.
// Terminals send the mouse wheel there as the up and down arrows. Without
// wrapping, a character measured wrong is cut off and can't move the rest.
const OPEN = "\x1b[?1049h\x1b[?25l\x1b[?7l";
const CLOSE = "\x1b[?7h\x1b[?25h\x1b[?1049l";

const COLOUR = /^\x1b\[[\d;]*m$/;
const ESCAPE =
  /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-?]*[ -/]*[@-~]|\x1b[^[\]]/g;
const CONTROL = /[\x00-\x08\x0b-\x1a\x1c-\x1f\x7f]/g;
const COLOUR_OR_CHARACTER = /\x1b\[[\d;]*m|[^\x1b]/gu;
const NO_WIDTH = /^[\p{Mark}\u200b-\u200d\ufe0e\ufe0f]$/u;
const DOUBLE_WIDTH =
  /^[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Emoji_Presentation}\uff01-\uff60]$/u;
// The voice agent logs `"error":null` when a conversation ends well.
const PROBLEM = /\berror\b(?!"?:\s*null)|⨯/i;

/** Keeps the colours, and drops codes that would move or clear the screen. */
function clean(line) {
  return line
    .replace(ESCAPE, (code) => (COLOUR.test(code) ? code : ""))
    .replaceAll("\t", "    ")
    .replace(CONTROL, "");
}

function widthOf(character) {
  if (NO_WIDTH.test(character)) return 0;
  return DOUBLE_WIDTH.test(character) ? 2 : 1;
}

function wrap(line, columns) {
  const rows = [];
  let row = "";
  let used = 0;
  let colour = "";
  for (const [part] of line.matchAll(COLOUR_OR_CHARACTER)) {
    if (part.startsWith("\x1b")) {
      colour = /^\x1b\[0?m$/.test(part) ? "" : colour + part;
      row += part;
      continue;
    }
    const width = widthOf(part);
    if (used + width > columns) {
      rows.push(row);
      row = colour;
      used = 0;
    }
    row += part;
    used += width;
  }
  rows.push(row);
  return rows;
}

/** `titles` maps each tab's name to its title, in order. The first one is open. */
export function openLogTabs(titles, { onInterrupt }) {
  const { stdin, stdout } = process;
  const tabs = Object.entries(titles).map(([name, title]) => ({
    name,
    title,
    lines: [],
    /** Rows between the last one and the bottom of the screen. */
    scroll: 0,
    hasProblem: false,
  }));
  let active = tabs[0];
  let isOpen = true;
  let redraw = null;

  const columns = () => stdout.columns || 80;
  const height = () => Math.max(1, (stdout.rows || 24) - BAR_ROWS);

  function visibleRows() {
    const needed = height() + active.scroll;
    const fromLast = [];
    for (
      let index = active.lines.length - 1;
      index >= 0 && fromLast.length < needed;
      index--
    ) {
      fromLast.push(...wrap(active.lines[index], columns()).reverse());
    }
    active.scroll = Math.max(
      0,
      Math.min(active.scroll, fromLast.length - height()),
    );
    return fromLast.slice(active.scroll, active.scroll + height()).reverse();
  }

  function tabBar() {
    return tabs
      .map((tab, index) => {
        const mark = tab.hasProblem ? `${RED}!${RESET}` : " ";
        const style = tab === active ? INVERSE : DIM;
        return `${style} ${index + 1} ${tab.title} ${RESET}${mark}`;
      })
      .join("");
  }

  function draw() {
    redraw = null;
    if (!isOpen) return;
    const body = visibleRows();
    while (body.length < height()) body.push("");
    const keys = active.scroll
      ? "Scrolled back. End returns to the newest line."
      : `1 to ${tabs.length} or ← → switch   ↑ ↓ scroll   Ctrl+C stop all`;
    const screen = [tabBar(), ...body, `${DIM}${keys}`]
      .map((row) => `${row}${RESET}${CLEAR_TO_EDGE}`)
      .join("\r\n");
    stdout.write(`\x1b[H${screen}`);
  }

  function scheduleDraw() {
    redraw ??= setTimeout(draw, REDRAW_MS);
  }

  function show(index) {
    active = tabs[(index + tabs.length) % tabs.length];
    active.hasProblem = false;
  }

  function onKeypress(_, key) {
    if (key.ctrl && key.name === "c") {
      onInterrupt();
      return;
    }
    const page = height() - 1;
    const digit = Number(key.sequence);
    if (digit >= 1 && digit <= tabs.length) show(digit - 1);
    else if (key.name === "left") show(tabs.indexOf(active) - 1);
    else if (key.name === "right") show(tabs.indexOf(active) + 1);
    else if (key.name === "up") active.scroll += 1;
    else if (key.name === "down") active.scroll -= 1;
    else if (key.name === "pageup") active.scroll += page;
    else if (key.name === "pagedown") active.scroll -= page;
    else if (key.name === "home") active.scroll = Infinity;
    else if (key.name === "end") active.scroll = 0;
    else return;
    active.scroll = Math.max(0, active.scroll);
    scheduleDraw();
  }

  function write(name, text) {
    const tab = tabs.find((candidate) => candidate.name === name);
    for (const line of text.split("\n").map(clean)) {
      tab.lines.push(line);
      // What someone scrolled back to read stays where it is.
      if (tab.scroll > 0) tab.scroll += wrap(line, columns()).length;
      if (tab !== active && PROBLEM.test(line)) tab.hasProblem = true;
    }
    if (tab.lines.length > KEPT_LINES) {
      tab.lines.splice(0, tab.lines.length - KEPT_LINES);
    }
    scheduleDraw();
  }

  /** Gives the terminal back. Lines written later are kept, but not shown. */
  function close() {
    if (!isOpen) return;
    isOpen = false;
    clearTimeout(redraw);
    stdin.off("keypress", onKeypress);
    stdin.setRawMode(false);
    stdin.pause();
    stdout.off("resize", scheduleDraw);
    stdout.write(CLOSE);
  }

  function lastLines(name, count) {
    const tab = tabs.find((candidate) => candidate.name === name);
    return tab.lines.slice(-count).map((line) => `${line}${RESET}`);
  }

  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.on("keypress", onKeypress);
  stdin.resume();
  stdout.on("resize", scheduleDraw);
  // A crash of the launcher must not leave the terminal unusable.
  process.once("exit", close);
  stdout.write(OPEN);
  draw();

  return { write, close, lastLines };
}
