import { REDACTED } from "./redact.js";

type Node = {
  /** How many characters of a known text lead here. */
  depth: number;
  next: Map<string, Node>;
  /** Where the search goes on from when the next character is not in `next`. */
  fallback: Node | null;
  /** The longest known text that ends here. */
  found: { length: number; to: string } | null;
};

type Hit = { start: number; end: number; to: string };

// Of all known texts together: each character takes a node. Past what any site
// writes in its addresses.
const MAX_KNOWN_LENGTH = 100_000;

// Dropped together: dropping each one alone moves all that follow.
const MAX_WRITTEN = 10_000;

const createNode = (depth: number): Node => ({
  depth,
  next: new Map(),
  fallback: null,
  found: null,
});

function buildSearch(known: [from: string, to: string][]) {
  const root = createNode(0);
  let left = MAX_KNOWN_LENGTH;
  // The latest first: they matter most when there are too many.
  for (const [from, to] of [...known].reverse()) {
    if (from.length > left) continue;
    left -= from.length;
    let node = root;
    for (let at = 0; at < from.length; at += 1) {
      const char = from.charAt(at);
      const next = node.next.get(char) ?? createNode(at + 1);
      node.next.set(char, next);
      node = next;
    }
    node.found = { length: from.length, to };
  }
  // The nodes nearest to the root first: a fallback is always nearer.
  const nodes = [root];
  for (const node of nodes) {
    for (const [char, next] of node.next) {
      let from = node.fallback;
      while (from && !from.next.has(char)) from = from.fallback;
      next.fallback = from?.next.get(char) ?? root;
      next.found ??= next.fallback.found;
      nodes.push(next);
    }
  }
  return root;
}

/**
 * Replaces each known text by another, the longest where they overlap. `known`
 * has the latest last, which are the ones it keeps when they are too many. It reads
 * a text once whatever it holds (the Aho-Corasick search), so nobody can keep a
 * server busy with an address and a page made to fit each other. In a browser
 * `replaceAll` does, which is smaller.
 */
export function replaceTexts(known: [from: string, to: string][]) {
  const root = buildSearch(known);

  return (text: string) => {
    let node = root;
    let safe = "";
    let kept = 0;
    // Found: those before `written` are written, and a longer one may still take
    // the place of the others.
    const hits: Hit[] = [];
    let written = 0;

    const write = ({ start, end, to }: Hit) => {
      safe += text.slice(kept, start) + to;
      kept = end;
    };

    for (let at = 0; at < text.length; at += 1) {
      const char = text.charAt(at);
      while (node.fallback && !node.next.has(char)) node = node.fallback;
      node = node.next.get(char) ?? root;

      // What is found from here on starts at `open` or later.
      const open = at + 1 - node.depth;
      let next = hits[written];
      while (next && next.end <= open) {
        write(next);
        written += 1;
        next = hits[written];
      }
      if (written > MAX_WRITTEN) {
        hits.splice(0, written);
        written = 0;
      }

      if (!node.found) continue;
      const hit = {
        start: at + 1 - node.found.length,
        end: at + 1,
        to: node.found.to,
      };
      let last = hits.at(-1);
      while (last && last.start >= hit.start) {
        hits.pop();
        last = hits.at(-1);
      }
      if (last && last.end > hit.start) {
        last.end = hit.end;
        last.to = REDACTED;
      } else {
        hits.push(hit);
      }
    }
    hits.slice(written).forEach(write);
    return safe + text.slice(kept);
  };
}
