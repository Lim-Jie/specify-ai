import type {
  EventType,
  eventWithTime,
  IncrementalSource,
  serializedNodeWithId,
} from "@rrweb/types";
import {
  BLOCK_ATTRIBUTE,
  hasPrivateName,
  MASK_ATTRIBUTE,
  TEXT_FIELDS,
} from "@workspace/widget-core";

import { WIDGET_ATTRIBUTE } from "../capture-attributes.js";
import { hideInAttribute, watchFrame } from "./page-secrets.js";

// Keeps what a site marks private out of a Recording where rrweb does not. It
// masks text and typed values only, copies every attribute as it is, and does
// not look past a shadow root or a frame for the mark around it. The secrets of
// the addresses in an attribute are hidden on the way.

// `@rrweb/types` is a types-only dependency here.
const FULL_SNAPSHOT = 2 as EventType.FullSnapshot;
const INCREMENTAL_SNAPSHOT = 3 as EventType.IncrementalSnapshot;
const MUTATION = 0 as IncrementalSource.Mutation;
const INPUT = 5 as IncrementalSource.Input;

const MASKED = `[${MASK_ATTRIBUTE}]`;

/**
 * For rrweb's own masking. What the Reviewer typed or picked is masked in these
 * like the value of a native field.
 */
export const MASK_TEXT_SELECTOR = `${MASKED}, ${TEXT_FIELDS}`;
// The Widget's host renders as `display: contents`, so its placeholder is empty
// and sizeless, and its shadow root is never serialized.
export const BLOCK_SELECTOR = `[${BLOCK_ATTRIBUTE}], [${WIDGET_ATTRIBUTE}]`;

// rrweb masks what they hold now, but not what they held when they came, nor a
// hidden or a file input. The value of a button is its label.
const TYPED_FIELDS = `input${[
  "submit",
  "button",
  "reset",
  "image",
  "radio",
  "checkbox",
]
  .map((type) => `:not([type="${type}"])`)
  .join("")}, textarea, select`;

// The attributes a page is laid out and styled by. A masked element has every
// other one masked, so one nobody thought of can't tell what is private.
const KEPT = new Set(
  (
    "class style id type role slot part dir lang hidden popover width height size cols rows " +
    "colspan rowspan span wrap align valign bgcolor background border cellpadding cellspacing " +
    "color face nowrap start sizes media rel contenteditable tabindex sandbox src srcset poster href " +
    "xlink:href xml:space xmlns xmlns:xlink _cssText " +
    "aria-checked aria-current aria-haspopup aria-orientation aria-pressed aria-sort " +
    "data-align data-mode data-orientation data-placement data-popper-placement data-side " +
    "data-size data-slot data-state data-theme data-variant"
  ).split(" "),
);
// The same for a drawing: its shape, its paint and how it moves.
const KEPT_IN_A_DRAWING = new Set(
  (
    "x y x1 x2 y1 y2 cx cy dx dy fx fy fr r rx ry d points viewBox preserveAspectRatio " +
    "refX refY orient offset rotate transform fill fill-opacity fill-rule stroke " +
    "stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit " +
    "stroke-opacity stroke-width opacity stop-color stop-opacity flood-color flood-opacity " +
    "lighting-color color-interpolation color-interpolation-filters font-family font-size " +
    "font-size-adjust font-stretch font-style font-variant font-weight text-anchor " +
    "text-decoration text-rendering letter-spacing word-spacing writing-mode dominant-baseline " +
    "alignment-baseline baseline-shift clip-path clip-rule mask filter cursor display " +
    "overflow visibility pointer-events shape-rendering image-rendering vector-effect " +
    "paint-order marker marker-start marker-mid marker-end markerWidth markerHeight " +
    "markerUnits pathLength textLength lengthAdjust gradientUnits gradientTransform spreadMethod patternUnits patternTransform " +
    "patternContentUnits clipPathUnits maskUnits maskContentUnits filterUnits primitiveUnits " +
    "in in2 result mode operator values tableValues stdDeviation radius order scale " +
    "k1 k2 k3 k4 slope intercept amplitude exponent seed baseFrequency numOctaves stitchTiles " +
    "kernelMatrix divisor bias targetX targetY edgeMode preserveAlpha surfaceScale " +
    "diffuseConstant specularConstant specularExponent azimuth elevation z pointsAtX pointsAtY " +
    "pointsAtZ limitingConeAngle xChannelSelector yChannelSelector transform-origin mask-type " +
    "requiredExtensions systemLanguage startOffset side method spacing direction " +
    "attributeName dur begin end from to by calcMode repeatCount repeatDur keyTimes keySplines " +
    "keyPoints path additive accumulate"
  ).split(" "),
);
// What rrweb adds itself, such as a scroll position, but not a frame's address.
const ADDED_BY_RRWEB = /^rr_(?!src$)/;
// The names of an element, which may repeat what is private inside it.
const NAMES =
  /^(aria-(label|description|valuetext|roledescription|placeholder)|title|alt|label|placeholder|summary)$/;
// The names a field has of its own, rather than from what it holds.
const FIELD_NAMES = new Set([
  "aria-label",
  "aria-placeholder",
  "data-placeholder",
  "placeholder",
]);
const NO_WORDS = /^(true|false)?$/;
// A mark, or a field that may come with a value.
const PRIVATE_SOURCE = new RegExp(
  `${MASK_ATTRIBUTE}|${BLOCK_ATTRIBUTE}|<input|<textarea|contenteditable`,
  "i",
);
const UNREADABLE_FRAME = '[sandbox]:not([sandbox~="allow-same-origin" i])';

type NodeOf = (id: number) => Node | null;

/** What a node sits in. */
type Around = { mask: boolean; field: boolean; block: boolean };
const NOTHING: Around = { mask: false, field: false, block: false };
const ANYTHING = `${MASK_TEXT_SELECTOR}, ${BLOCK_SELECTOR}`;

const stars = (text: string) => text.replace(/\S/g, "*");

/**
 * A property of a node as the browser gives it. A form answers with its own
 * field of that name instead, such as `<input name="matches">`.
 */
const read = <K extends keyof Element>(node: Node, name: K) =>
  Reflect.get(Element.prototype, name, node) as Element[K];

const matches = (element: Node, selector: string) =>
  read(element, "matches").call(element, selector);

/** Tells what a node sits in as it is shown: past slots, shadow roots and frames. */
function createAroundReader() {
  // Each parent is read once: a snapshot asks for every node of the page.
  const known = new Map<Node, Around & { isHost: boolean }>();

  /** What the children of a node sit in. */
  function inside(node: Node, outside = around(node)) {
    const seen = known.get(node);
    if (seen) return seen;
    const type = read(node, "nodeType");
    const isElement = type === Node.ELEMENT_NODE;
    const isEditor =
      type === Node.DOCUMENT_NODE && (node as Document).designMode === "on";
    const isMarked = isElement && matches(node, ANYTHING);
    const result = {
      mask: outside.mask || (isMarked && matches(node, MASKED)),
      field:
        outside.field || isEditor || (isMarked && matches(node, TEXT_FIELDS)),
      block: outside.block || (isMarked && matches(node, BLOCK_SELECTOR)),
      isHost: isElement && read(node, "shadowRoot") !== null,
    };
    known.set(node, result);
    return result;
  }

  function around(node: Node): Around {
    const parent = read(node, "parentNode");
    if (parent) {
      const inParent = inside(parent);
      // A slot is inside the parent too, so nothing of the parent is missed.
      const slot = inParent.isHost && slotOf(node);
      return slot ? inside(slot) : inParent;
    }
    const outside =
      read(node, "nodeType") === Node.DOCUMENT_FRAGMENT_NODE
        ? (node as ShadowRoot).host
        : (node as Document).defaultView?.frameElement;
    return outside ? inside(outside) : NOTHING;
  }

  return { around, inside };
}

/** The slot that shows a node of a web component, unless its shadow root is closed. */
function slotOf(node: Node) {
  return read(node, "nodeType") === Node.ELEMENT_NODE
    ? read(node, "assignedSlot")
    : (node as Text).assignedSlot;
}

/** Whether a style holds a text for the style sheet to show, beside addresses. */
const holdsText = (style: string) =>
  /["']/.test(style.replace(/url\((?:"[^"]*"|'[^']*')\)/g, ""));

/** Without the custom properties that hold a text, and without comments. */
function withoutWords(style: unknown) {
  if (typeof style !== "string") {
    // rrweb gives a change as the new value of each property, `false` for none.
    return Object.fromEntries(
      Object.entries(style as object).map(([property, value]) => [
        property,
        property.startsWith("--") && holdsText(String(value)) ? false : value,
      ]),
    );
  }
  const mayHoldText = style.includes("--") && holdsText(style);
  if (!mayHoldText && !style.includes("/*")) return style;

  // Left to the browser, which knows where a value ends.
  const { style: parsed } = document.createElement("i");
  parsed.cssText = style;
  for (const property of Array.from(parsed)) {
    if (
      property.startsWith("--") &&
      holdsText(parsed.getPropertyValue(property))
    ) {
      parsed.removeProperty(property);
    }
  }
  return parsed.cssText;
}

// What a `<link>` names is a style sheet, or nothing that shows in a replay.
const NAMES_A_PAGE = 'a, area, link:not([rel~="stylesheet" i])';

function isKept(name: string, element: Element) {
  if (name.endsWith("href") && matches(element, NAMES_A_PAGE)) return false;
  return (
    KEPT.has(name) ||
    ADDED_BY_RRWEB.test(name) ||
    (KEPT_IN_A_DRAWING.has(name) &&
      read(element, "namespaceURI") === "http://www.w3.org/2000/svg")
  );
}

function isDropped(
  name: string,
  value: unknown,
  element: Element,
  isField: boolean,
) {
  // What a native select has picked, which rrweb leaves out of a snapshot too.
  if (name === "selected") return element.localName === "option";
  // Radio buttons whose names are masked to one length would undo each other.
  if (name === "name") return isField;
  if (name !== "srcdoc") return false;
  // A frame whose page can be read is recorded with that page, marks and all.
  // One that is being sandboxed still gives its old page.
  const isReadable =
    !matches(element, UNREADABLE_FRAME) &&
    (element as HTMLIFrameElement).contentDocument !== null;
  return isField || isReadable || PRIVATE_SOURCE.test(String(value));
}

/** The fields in an element, with what each one holds. */
const readFieldsIn = (element: Element) =>
  Array.from(
    read(element, "querySelectorAll").call(element, TYPED_FIELDS),
    (field) => ({ field, typed: (field as HTMLInputElement).value.trim() }),
  );

/** Whether a field is at most three levels inside an element. */
function isRightInside(field: Element, element: Element) {
  let at: Node | null = field;
  for (let level = 0; level < 3 && at; level++) {
    at = read(at, "parentNode");
    if (at === element) return true;
  }
  return false;
}

/** `hasPrivateName`, or yes when the element has fields of its own in the way. */
function mayHavePrivateName(element: Element) {
  try {
    return hasPrivateName(element);
  } catch {
    return true;
  }
}

function maskAttributes<A extends object>(
  element: Element,
  attributes: A,
  around: Around,
  inside: Around,
) {
  // An input in the box of a custom select is the field itself.
  const isPrivate =
    inside.mask || (around.field && !matches(element, "input, textarea"));
  const isField = isPrivate || inside.field;
  // Read once at most: a page may have many attributes around many fields.
  let fields: ReturnType<typeof readFieldsIn> | undefined;
  // Whether a field right inside holds what the attribute says, as in a box that
  // grows with its text. The copy may lag behind what is typed. Further out it
  // is rather the page's own word, such as the theme picked in a menu.
  const repeatsField = (value: string) =>
    (fields ??= readFieldsIn(element)).some(
      ({ field, typed }) =>
        typed.startsWith(value.trim()) && isRightInside(field, element),
    );
  const isMasked = (name: string, value: string) => {
    if (isPrivate || (isField && !FIELD_NAMES.has(name))) {
      return !isKept(name, element);
    }
    if (name === "value") {
      // A web component may be a field, and rrweb masks none.
      return (
        matches(element, TYPED_FIELDS) ||
        read(element, "localName").includes("-")
      );
    }
    // The choices of a native select are recorded, so their names may be too.
    if (NAMES.test(name) && !matches(element, "option, optgroup")) {
      return mayHavePrivateName(element) || repeatsField(value);
    }
    return (
      name.startsWith("data-") && !isKept(name, element) && repeatsField(value)
    );
  };
  const maskValue = (name: string, value: unknown) => {
    if (isPrivate && name === "style" && value) return withoutWords(value);
    if (typeof value !== "string" || NO_WORDS.test(value)) return value;
    if (isMasked(name, value)) return stars(value);
    // A replay loads or styles by what is kept, which has to stay as it is, and
    // a preload names one of those.
    return isKept(name, element)
      ? value
      : hideInAttribute(value, !matches(element, "link[as]"));
  };
  return Object.fromEntries(
    Object.entries(attributes)
      .filter(([name, value]) => !isDropped(name, value, element, isField))
      .map(([name, value]) => [name, maskValue(name, value)]),
  ) as A;
}

function maskText(node: Node, text: string, { mask, field }: Around) {
  const parent = (read(node, "parentNode") as Element | null)?.localName;
  // What stands in for a script or a frame, read by the browser as one text with
  // its marks. A replay shows it at most inside a web component.
  if (parent === "noscript" || parent === "iframe") return "";
  // What the field held when it came, which rrweb copies once it is cleared.
  if (parent === "textarea") return stars(text);
  return (mask || field) && parent !== "style" ? stars(text) : text;
}

/**
 * Masks what is private in an event, in place: it is ours once emitted.
 * `nodeOf` gives the node of the page behind the id of a recorded one. Nothing
 * stays of one that has none, since nothing says it is not private.
 */
export function maskPrivateContent(event: eventWithTime, nodeOf: NodeOf) {
  const { around, inside } = createAroundReader();

  function maskNode(node: serializedNodeWithId) {
    const onPage = nodeOf(node.id);
    const sitsIn = onPage && around(onPage);
    if (!sitsIn || sitsIn.block) {
      if ("childNodes" in node) node.childNodes = [];
      return false;
    }
    if (read(onPage, "nodeType") === Node.DOCUMENT_NODE) {
      const { defaultView } = onPage as Document;
      if (defaultView) watchFrame(defaultView);
    }
    if ("attributes" in node) {
      node.attributes = maskAttributes(
        onPage as Element,
        node.attributes,
        sitsIn,
        inside(onPage, sitsIn),
      );
    } else if ("textContent" in node) {
      node.textContent = maskText(onPage, node.textContent, sitsIn);
    }
    if ("childNodes" in node) {
      node.childNodes = node.childNodes.filter(maskNode);
    }
    return true;
  }

  // rrweb blocks the element itself, but still reports its shadow root. What has
  // left the page is out of reach of the mark that was around it.
  function findShown(id: number) {
    const node = nodeOf(id);
    const isShown = node && read(node, "isConnected") && !around(node).block;
    return isShown ? node : null;
  }

  if (event.type === FULL_SNAPSHOT) maskNode(event.data.node);
  if (event.type !== INCREMENTAL_SNAPSHOT) return;

  const { data } = event;
  if (data.source === MUTATION) {
    data.adds = data.adds.filter(
      ({ node }) => findShown(node.id) && maskNode(node),
    );
    data.texts = data.texts.filter((text) => {
      const node = findShown(text.id);
      if (node && text.value) {
        text.value = maskText(node, text.value, around(node));
      }
      return node;
    });
    data.attributes = data.attributes.filter((change) => {
      const element = findShown(change.id) as Element | null;
      if (element) {
        change.attributes = maskAttributes(
          element,
          change.attributes,
          around(element),
          inside(element),
        );
      }
      return element;
    });
  } else if (data.source === INPUT) {
    const input = findShown(data.id);
    if (
      !input ||
      inside(input).mask ||
      inside(input).field ||
      matches(input, TYPED_FIELDS)
    ) {
      data.text = stars(data.text);
    }
  }
}
