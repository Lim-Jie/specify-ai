import type { SuggestedChange, TrialEdit } from "@workspace/voice-protocol";
import { MAX_ADDED_HTML_LENGTH } from "@workspace/voice-protocol";
import { holdsPrivateText, isMasked, MASKED } from "@workspace/widget-core";

import { toHex } from "./colour.js";
import { labelOf } from "./element-summary.js";
import { isInline, readText, styleOf } from "./element-text.js";
import { PageError } from "./rpc-reply.js";
import { buildTrialElements, isSafeValue } from "./trial-html.js";

/** One thing done to the page, which can be taken back and done again. */
export type Step = {
  element: Element;
  /** What it was put next to or in. */
  target?: Element;
  kind: SuggestedChange["kind"];
  property: string | null;
  before: string | null;
  after: string;
  /** A look as it was given, where `after` is what it comes to. */
  written?: string;
  apply: () => void;
  revert: () => void;
  /** Whether its old place is gone, so that it cannot go back there. */
  isAdrift?: () => boolean;
};

type Place = Extract<TrialEdit, { kind: "move" }>["place"];

/** The last one first, which is how things done in a row are taken back. */
export function backwards<T>(items: readonly T[]) {
  return [...items].reverse();
}
type Styled = HTMLElement | SVGElement;

const MAX_WORDS_LENGTH = 40;

function isStyled(element: Element): element is Styled {
  return "style" in element;
}

const NO_COLOUR = "rgba(0, 0, 0, 0)";

export function readLook(element: Element, property: string) {
  const value = styleOf(element).getPropertyValue(property).trim();
  return value === NO_COLOUR ? "transparent" : (toHex(value) ?? value);
}

/**
 * Takes a property out of a style, and answers how to give it back. A part such
 * as `border-top-color` goes along with `border-color`.
 */
function takeOut(style: CSSStyleDeclaration, property: string) {
  const given = [property, ...Array.from(style)].map((name) => ({
    name,
    value: style.getPropertyValue(name),
    priority: style.getPropertyPriority(name),
  }));
  style.removeProperty(property);
  const left = new Set(Array.from(style));
  return () => {
    for (const { name, value, priority } of given) {
      if (value && !left.has(name)) style.setProperty(name, value, priority);
    }
  };
}

/**
 * Changes one look. A transition of the site would show and report the old
 * value for a while, so it is held back until the new one is in.
 */
export function styleStep(
  element: Element,
  property: string,
  value: string,
): Step {
  if (!isStyled(element)) {
    throw new PageError("refused", "This element has no style of its own.");
  }
  if (!isSafeValue(value)) {
    throw new PageError("refused", `${property} may not load a file.`);
  }
  const { style } = element;
  const read = () =>
    `${style.getPropertyValue(property)} ${style.getPropertyPriority(property)}`;
  const change = (make: () => void) => {
    const giveBack = takeOut(style, "transition");
    style.setProperty("transition", "none", "important");
    make();
    const look = readLook(element, property);
    style.removeProperty("transition");
    giveBack();
    return look;
  };
  let revert: () => void = () => undefined;
  // Reads what is there each time: what is beneath it may have changed.
  const apply = () => {
    const hadStyle = element.hasAttribute("style");
    let giveBack: () => void = () => undefined;
    const look = change(() => {
      // A value the browser refuses would leave the last one standing.
      giveBack = takeOut(style, property);
      style.setProperty(property, value, "important");
    });
    const given = read();
    revert = () => {
      change(() => {
        // The site has written its own since, which stays.
        if (read() !== given) return;
        style.removeProperty(property);
        giveBack();
      });
      // Read first: Chrome writes the attribute late, and would bring it back.
      const isBare = element.getAttribute("style") === "";
      if (isBare && !hadStyle) element.removeAttribute("style");
    };
    return look;
  };
  const before = readLook(element, property);
  const after = apply();
  if (!style.getPropertyValue(property)) {
    revert();
    throw new PageError(
      "invalid_params",
      `"${value}" is not a value for ${property}.`,
    );
  }
  return {
    element,
    kind: "style",
    property,
    before,
    after,
    written: value,
    apply: () => void apply(),
    revert: () => revert(),
  };
}

/** The pieces of text of an element that reads as one line or paragraph. */
function textPieces(element: Element) {
  const pieces: Text[] = [];
  const collect = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if ((child.nodeValue ?? "").trim()) pieces.push(child as Text);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const inner = child as Element;
        if (inner.namespaceURI?.endsWith("svg")) continue;
        if (!isInline(styleOf(inner)) && inner.textContent.trim()) {
          throw new PageError(
            "refused",
            "This element holds several texts. Give the ref of the one to change.",
          );
        }
        collect(inner);
      }
    }
  };
  collect(element);
  return pieces;
}

function textStep(element: Element, text: string): Step {
  const attribute = element.matches("input[type=submit], input[type=button]")
    ? "value"
    : "placeholder";
  if (element.matches("input, textarea")) {
    let was = element.getAttribute(attribute);
    return {
      element,
      kind: "text",
      property: null,
      before: isMasked(element) ? MASKED : was,
      after: text,
      apply() {
        was = element.getAttribute(attribute);
        element.setAttribute(attribute, text);
      },
      revert() {
        if (element.getAttribute(attribute) !== text) return;
        if (was === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, was);
      },
    };
  }
  const pieces = textPieces(element);
  const first = pieces[0] ?? element.ownerDocument.createTextNode("");
  const read = () => pieces.map((piece) => piece.nodeValue ?? "");
  let was = read();
  const before = was.join("").replace(/\s+/g, " ").trim();
  return {
    element,
    kind: "text",
    property: null,
    // Raw text: a private part inside would come out as it is.
    before: holdsPrivateText(element) ? MASKED : before || null,
    after: text,
    // The site may still hold on to these nodes, so they stay and only say
    // something else.
    apply() {
      was = read();
      if (pieces.length === 0) element.append(first);
      pieces.forEach((piece) => (piece.nodeValue = ""));
      first.nodeValue = text;
    },
    revert() {
      if (pieces.length === 0) first.remove();
      pieces.forEach((piece, index) => {
        // What the site has written since stays.
        if (piece.nodeValue !== (index === 0 ? text : "")) return;
        piece.nodeValue = was[index] ?? "";
      });
    },
  };
}

function put(nodes: Node[], place: Place, target: Element) {
  if (place === "before") target.before(...nodes);
  if (place === "after") target.after(...nodes);
  if (place === "first_in") target.prepend(...nodes);
  if (place === "last_in") target.append(...nodes);
}

/**
 * A list or an item goes by its words, as it seldom has a name. Null for a box
 * with neither, such as one that was hidden to make room.
 */
function wordsFor(element: Element | null) {
  if (!element) return null;
  const label = labelOf(element);
  const text = label.includes('"') ? "" : readText(element);
  if (text) return `${label} "${text.slice(0, MAX_WORDS_LENGTH)}"`;
  return label === "text" ? null : label;
}

/** Where an element sits, in words a developer can follow. */
export function describePlace(element: Element): string {
  const previous = wordsFor(element.previousElementSibling);
  if (previous) return `After ${previous}`;
  const next = wordsFor(element.nextElementSibling);
  if (next) return `Before ${next}`;
  // Alone in a box, such as a link in its list item: the box says where.
  const { body } = element.ownerDocument;
  const parent = element.parentElement;
  return parent && parent !== body ? describePlace(parent) : "On the page";
}

function requirePlace(place: Place, target: Element) {
  const { body, documentElement } = target.ownerDocument;
  const isBeside = place === "before" || place === "after";
  if (target === documentElement || (isBeside && target === body)) {
    throw new PageError("refused", "Nothing can go there.");
  }
}

/** By the parent an element was moved out of, what stands there for it. */
const marksIn = new WeakMap<Node, Map<Node, Comment>>();

/**
 * Leaves a mark where an element is moved away from. The site's own code still
 * counts it among the children there, and would have the browser throw when it
 * takes it out or puts something before it, which can bring the whole page
 * down. The mark answers for it instead.
 */
function leaveMark(element: Element, mark: Comment) {
  const home = element.parentNode;
  element.before(mark);
  if (!home) return;
  const marks = marksIn.get(home) ?? new Map<Node, Comment>();
  marksIn.set(home, marks.set(element, mark));
  const { appendChild, insertBefore, removeChild } = Node.prototype;
  const standIn = (node: Node) => {
    const own = marks.get(node);
    return own?.parentNode === home ? own : node;
  };
  Object.assign(home, {
    appendChild(node: Node) {
      appendChild.call(home, standIn(node));
      return node;
    },
    insertBefore(node: Node, before: Node | null) {
      insertBefore.call(home, standIn(node), before && standIn(before));
      return node;
    },
    removeChild(node: Node) {
      removeChild.call(home, standIn(node));
      if (marks.delete(node)) node.parentNode?.removeChild(node);
      return node;
    },
  });
}

/** Puts the element back in the place of its mark. */
function takeMark(element: Element, mark: Comment) {
  const home = mark.parentNode;
  if (!home) return;
  mark.replaceWith(element);
  const marks = marksIn.get(home);
  marks?.delete(element);
  if (marks?.size) return;
  for (const name of ["appendChild", "insertBefore", "removeChild"]) {
    Reflect.deleteProperty(home, name);
  }
}

function moveStep(element: Element, place: Place, target: Element): Step {
  requirePlace(place, target);
  if (element.contains(target)) {
    throw new PageError("refused", "An element can't go inside itself.");
  }
  const mark = element.ownerDocument.createComment("");
  const before = describePlace(element);
  const apply = () => {
    leaveMark(element, mark);
    put([element], place, target);
  };
  const revert = () => {
    // The site may have drawn its old place anew, with an element of its own.
    if (mark.parentNode) takeMark(element, mark);
    else element.remove();
  };
  apply();
  const after = describePlace(element);
  revert();
  return {
    element,
    target,
    kind: "move",
    property: null,
    before,
    after,
    apply,
    revert,
    isAdrift: () => !mark.parentNode,
  };
}

/** Puts an element of the site where `stand` has kept its place. */
export function standInStep(stand: Element, element: Element): Step {
  const mark = element.ownerDocument.createComment("");
  return {
    element,
    kind: "move",
    property: null,
    before: null,
    after: "",
    apply() {
      leaveMark(element, mark);
      stand.replaceWith(element);
    },
    revert() {
      element.replaceWith(stand);
      takeMark(element, mark);
    },
    isAdrift: () => !mark.parentNode,
  };
}

function addStep(html: string, place: Place, target: Element): Step[] {
  requirePlace(place, target);
  const elements = buildTrialElements(html, target.ownerDocument);
  const added =
    place === "after" || place === "first_in"
      ? // Each one goes to the same spot, so the last one ends up first.
        backwards(elements)
      : elements;
  return added.map((element) => ({
    element,
    target,
    kind: "add",
    property: null,
    before: null,
    after: element.outerHTML.slice(0, MAX_ADDED_HTML_LENGTH),
    apply: () => put([element], place, target),
    revert: () => element.remove(),
  }));
}

function hideStep(element: Element): Step {
  const step = styleStep(element, "display", "none");
  return {
    ...step,
    kind: "hide",
    property: null,
    before: "Shown",
    after: "Hidden",
    written: undefined,
  };
}

function plan(
  edit: Extract<TrialEdit, { kind: "text" | "move" | "add" }>,
  find: (ref: string) => Element,
) {
  if (edit.kind === "text") return [textStep(find(edit.ref), edit.text)];
  if (edit.kind === "add") {
    return addStep(edit.html, edit.place, find(edit.target));
  }
  return [moveStep(find(edit.ref), edit.place, find(edit.target))];
}

/** Does one edit to the page and answers the steps it took. */
export function applyEdit(
  edit: TrialEdit,
  find: (ref: string) => Element,
): Step[] {
  // A style shows its new value only once it is in.
  if (edit.kind === "hide") return [hideStep(find(edit.ref))];
  if (edit.kind === "style") {
    const element = find(edit.ref);
    const steps: Step[] = [];
    try {
      for (const [property, value] of Object.entries(edit.styles)) {
        steps.push(styleStep(element, property, value));
      }
    } catch (error) {
      backwards(steps).forEach((step) => step.revert());
      throw error;
    }
    return steps;
  }
  const steps = plan(edit, find);
  steps.forEach((step) => step.apply());
  return steps;
}
