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

const createNode = (depth: number): Node => ({
  depth,
  next: new Map(),
  fallback: null,
  found: null,
});

function buildSearch(known: [from: string, to: string][]) {
  const root = createNode(0);
  let left = MAX_KNOWN_LENGTH;
  for (const [from, to] of known.sort(([a], [b]) => a.length - b.length)) {
    left -= from.length;
    if (left < 0) break;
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
 * Replaces each known text by another, the longest where they overlap. It reads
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
    // Found and not written yet: a longer one may still take their place.
    const hits: Hit[] = [];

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
      let [first] = hits;
      while (first && first.end <= open) {
        write(first);
        hits.shift();
        [first] = hits;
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
    hits.forEach(write);
    return safe + text.slice(kept);
  };
}
