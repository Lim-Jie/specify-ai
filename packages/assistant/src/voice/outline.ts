import { MAX_RPC_PAYLOAD_BYTES } from "@workspace/voice-protocol";
import {
  createPageRedactor,
  hasPrivateName,
  isInField,
  isMasked,
  redactUrl,
} from "@workspace/widget-core";

import { toHex } from "./colour.js";
import { kindOf } from "./element-kind.js";
import type { ElementRefs } from "./element-refs.js";
import {
  hasOwnText,
  isInline,
  readFieldName,
  readGroupName,
  readMediaName,
  readName,
  readText,
  styleOf,
  visibilityOf,
} from "./element-text.js";
import { byteLength } from "./rpc-reply.js";
import { findScroller } from "./scrolling.js";

/** One element worth naming, and the ones inside it. */
type Entry = {
  element: Element;
  role: string;
  text: string;
  isGroup: boolean;
  isText: boolean;
  faded: boolean;
  children: Entry[];
};

type VisitContext = {
  /** Text already told by an enclosing line: all of it, or its inline part. */
  told: "none" | "inline" | "all";
  faded: boolean;
  /** Reading inside one element: icons get a line too. */
  detailed: boolean;
};

export type OutlineOptions = { query?: string; within?: Element };

export type Outline = { outline: string; truncated: boolean };

// Room for the address, the title and the envelope around the outline.
const ENVELOPE_BYTES = 1024;
const MAX_VISITED = 20_000;

const TEXT_LENGTH = 120;
const DETAILED_TEXT_LENGTH = 600;
const SHORT_TEXT_LENGTH = 40;

const pageRedactor = createPageRedactor();

function describe(element: Element, context: VisitContext) {
  const kind = kindOf(element);
  if (!kind) return null;
  if (kind.role === "icon") {
    // An icon without a name says nothing until somebody looks closer.
    const name = readMediaName(element);
    if (!name && !context.detailed) return null;
    return { ...kind, text: name };
  }
  if (kind.type === "field") return { ...kind, text: readFieldName(element) };
  if (kind.type === "media") return { ...kind, text: readMediaName(element) };
  if (kind.type === "name") return { ...kind, text: readName(element) };
  return { ...kind, text: readGroupName(element) };
}

/** Whether a label is the name of the control it is for, which tells its text. */
function namesItsControl(label: Element, context: VisitContext) {
  const control = "control" in label ? (label.control as Element | null) : null;
  if (!control) return false;
  // Sites hide a radio or a file input and draw its label instead.
  const visibility = visibilityOf(control, styleOf(control));
  const isTold = visibility === "shown" || visibility === "faded";
  return isTold && describe(control, context)?.text === readText(label);
}

function createVisitor() {
  let visited = 0;

  function visitChildren(element: Element, context: VisitContext): Entry[] {
    return [...element.children].flatMap((child) => visit(child, context));
  }

  function visit(element: Element, context: VisitContext): Entry[] {
    visited += 1;
    if (visited > MAX_VISITED) return [];
    const style = styleOf(element);
    const visibility = visibilityOf(element, style);
    if (visibility === "hidden" || visibility === "clipped") return [];

    const inline = isInline(style);
    const told = context.told === "inline" && !inline ? "none" : context.told;
    const inner = {
      ...context,
      told,
      faded: context.faded || visibility === "faded",
    };
    if (visibility === "self-hidden") return visitChildren(element, inner);

    const entry = {
      element,
      faded: inner.faded,
      isGroup: false,
      isText: false,
    };
    const found = describe(element, inner);
    if (found) {
      const leaf = found.type === "media" || found.type === "field";
      const children = leaf
        ? []
        : visitChildren(element, {
            ...inner,
            told: found.type === "name" ? "all" : told,
          });
      const isGroup = found.type === "group";
      if (isGroup && !found.text && children.length < 2) return children;
      return [
        { ...entry, role: found.role, text: found.text, isGroup, children },
      ];
    }
    if (element.tagName === "svg") return [];

    if (element.tagName === "LABEL" && namesItsControl(element, inner)) {
      return visitChildren(element, { ...inner, told: "all" });
    }
    if (told === "none" && hasOwnText(element) && !isInField(element)) {
      return [
        {
          ...entry,
          role: "text",
          text: readText(element, { inlineOnly: true }),
          isText: true,
          children: visitChildren(element, { ...inner, told: "inline" }),
        },
      ];
    }
    return visitChildren(element, inner);
  }

  return visit;
}

function columnOf(left: number, width: number, viewWidth: number) {
  if (width >= viewWidth * 0.9) return "full width";
  const center = (left + width / 2) / viewWidth;
  if (center < 0.36) return "left";
  return center > 0.64 ? "right" : "center";
}

function fieldDetails(element: Element) {
  if (element.tagName === "SELECT") {
    const options = [...element.querySelectorAll("option")]
      .filter((option) => !isMasked(option))
      .slice(0, 8);
    return options.length
      ? `options: ${options.map((option) => option.text.trim()).join(", ")}`
      : "";
  }
  const type = element.getAttribute("type");
  return element.tagName === "INPUT" && type && type !== "text" ? type : "";
}

function linkTarget(element: Element) {
  const href = element.getAttribute("href");
  if (!href || hasPrivateName(element)) return "";
  try {
    const { baseURI, defaultView } = element.ownerDocument;
    // A link to `#top` repeats the page's own address, secrets included, and
    // one to another page may carry them under another name.
    const safe = redactUrl(new URL(href, baseURI).toString());
    const redact = pageRedactor(defaultView ?? window);
    const url = new URL(redact?.(safe) ?? safe);
    const local = url.origin === new URL(baseURI).origin;
    const address = local
      ? `${url.pathname}${url.search}${url.hash}`
      : url.toString();
    return `to ${clip(address, 80)}`;
  } catch {
    return "";
  }
}

function clip(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function isTransparent(color: string) {
  return color === "transparent" || /[,/]\s*0\)$/.test(color);
}

const colourOf = (value: string) => toHex(value) ?? value;

/** The looks a reviewer may ask to change. */
function describeLooks(element: Element, full: boolean) {
  const style = styleOf(element);
  const looks = [
    `color ${colourOf(style.color)}`,
    `font ${style.fontSize}/${style.fontWeight}`,
  ];
  if (!isTransparent(style.backgroundColor)) {
    looks.push(`background ${colourOf(style.backgroundColor)}`);
  }
  if (full) {
    looks.push(
      `family ${style.fontFamily.split(",")[0] ?? ""}`,
      `padding ${style.padding}`,
      `margin ${style.margin}`,
      `radius ${style.borderRadius}`,
    );
    if (style.borderTopWidth !== "0px") {
      looks.push(
        `border ${style.borderTopWidth} ${colourOf(style.borderTopColor)}`,
      );
    }
  }
  return looks.join(", ");
}

type LineOptions = {
  refs: ElementRefs;
  textLength: number;
  viewWidth: number;
  scrollY: number;
  /** The element read in detail, null when reading the whole page. */
  within: Element | null;
};

function toLine(entry: Entry, depth: number, options: LineOptions) {
  const { element } = entry;
  const { left, top, width, height } = element.getBoundingClientRect();
  const details = [
    columnOf(left, width, options.viewWidth),
    `y${Math.round(top + options.scrollY)}`,
    `${Math.round(width)}x${Math.round(height)}`,
    entry.role === "link" ? linkTarget(element) : "",
    fieldDetails(element),
    entry.faded ? "not visible yet" : "",
    options.within ? describeLooks(element, element === options.within) : "",
  ].filter((detail) => detail !== "");
  const text = entry.text
    ? ` ${JSON.stringify(clip(entry.text, options.textLength))}`
    : "";
  return `${"  ".repeat(depth)}${entry.role}${text} [${options.refs.refOf(element)}] ${details.join(", ")}`;
}

function searchable(entry: Entry) {
  return `${entry.role} ${entry.text} ${linkTarget(entry.element)}`.toLowerCase();
}

/** Keeps the entries that match and the ones around them. */
function filterEntries(
  entries: Entry[],
  matches: (entry: Entry) => boolean,
): Entry[] {
  return entries.flatMap((entry) => {
    // All of a matching part is of interest: "the footer", "the menu".
    if (matches(entry) && !entry.isText) return [entry];
    const children = filterEntries(entry.children, matches);
    return children.length || matches(entry) ? [{ ...entry, children }] : [];
  });
}

function search(entries: Entry[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const all = filterEntries(entries, (entry) => {
    const text = searchable(entry);
    return words.every((word) => text.includes(word));
  });
  if (all.length) return all;
  return filterEntries(entries, (entry) => {
    const text = searchable(entry);
    return words.some((word) => word.length > 2 && text.includes(word));
  });
}

function withoutTexts(entries: Entry[]): Entry[] {
  return entries.flatMap((entry) => {
    const children = withoutTexts(entry.children);
    return entry.isText ? children : [{ ...entry, children }];
  });
}

function flatten(entries: Entry[], depth = 0): [Entry, number][] {
  return entries.flatMap((entry) => [
    [entry, depth] as [Entry, number],
    ...flatten(entry.children, depth + 1),
  ]);
}

function linesWithin(lines: string[], budget: number) {
  let used = 0;
  const fitting = lines.findIndex((line) => {
    // As it travels: quotes and line breaks are escaped in the JSON reply.
    used += byteLength(JSON.stringify(line));
    return used > budget;
  });
  return fitting === -1 ? lines.length : fitting;
}

/** The parts of the page cut off, so the assistant can read them by name. */
function describeRest(rest: [Entry, number][], refs: ElementRefs) {
  const parts = rest
    .filter(([entry]) => entry.element.matches("main, section, footer, h1, h2"))
    .slice(0, 12)
    .map(
      ([entry]) =>
        `${entry.role}${entry.text ? ` ${JSON.stringify(clip(entry.text, SHORT_TEXT_LENGTH))}` : ""} [${refs.refOf(entry.element)}]`,
    );
  return [
    `${rest.length} more elements are not shown. Read with a query, or inside one of them with its ref.`,
    ...(parts.length ? [`Not shown: ${parts.join(", ")}`] : []),
  ].join("\n");
}

/**
 * An indented outline of a page for the assistant, cut to what one reply
 * carries. A long page first loses the length of its texts, then the texts,
 * then its end.
 */
export function readOutline(
  page: Document,
  refs: ElementRefs,
  { query, within }: OutlineOptions = {},
): Outline {
  const view = page.defaultView ?? window;
  // The User's page has secrets too, and the assistant may read another one.
  pageRedactor();
  const visit = createVisitor();
  const context = {
    told: "none",
    faded: false,
    detailed: Boolean(within),
  } as const;
  const read = visit(within ?? page.body, context);
  const entries = query ? search(read, query) : read;

  const scroller = findScroller(page);
  const scrollY = Math.round(scroller.scrollTop);
  const heading = `Page ${view.innerWidth} wide, ${scroller.scrollHeight} tall. On screen: y${scrollY} to y${scrollY + view.innerHeight}.`;
  if (query && entries.length === 0) {
    return {
      outline: `${heading}\nNothing on this page matches ${JSON.stringify(query)}. Read the page without a query.`,
      truncated: false,
    };
  }

  const options = {
    refs,
    viewWidth: view.innerWidth,
    scrollY,
    within: within ?? null,
  };
  const budget = MAX_RPC_PAYLOAD_BYTES - ENVELOPE_BYTES;
  const levels = [
    { entries, textLength: within ? DETAILED_TEXT_LENGTH : TEXT_LENGTH },
    { entries, textLength: SHORT_TEXT_LENGTH },
    { entries: withoutTexts(entries), textLength: SHORT_TEXT_LENGTH },
  ];
  for (const [index, level] of levels.entries()) {
    const flat = flatten(level.entries);
    const lines = flat.map(([entry, depth]) =>
      toLine(entry, depth, { ...options, textLength: level.textLength }),
    );
    const isLast = index === levels.length - 1;
    // The last level names what it leaves out, which takes room too.
    const kept = linesWithin(lines, isLast ? budget - 1500 : budget);
    if (kept === lines.length) {
      const note =
        index > 0 ? ["Long page: texts are shortened or left out."] : [];
      return {
        outline: [heading, ...note, ...lines].join("\n"),
        truncated: index > 0,
      };
    }
    if (isLast) {
      const rest = describeRest(flat.slice(kept), refs);
      return {
        outline: [heading, ...lines.slice(0, kept), rest].join("\n"),
        truncated: true,
      };
    }
  }
  return { outline: heading, truncated: true };
}
