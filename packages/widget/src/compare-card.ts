import {
  changeWords,
  framePicture,
  isColour,
  REFERRER_POLICY,
  splitComment,
} from "@workspace/widget-core";
import type {
  ChangeWords,
  FeedbackItem,
  Labels,
  PictureBox,
  SelectionGeometry,
  SuggestedChange,
} from "@workspace/widget-core";

import type { ViewerPicture } from "./picture-viewer.js";

/** The rest is on the board. */
const VALUES_SHOWN = 6;

/** Drawn from the Widget's variables, for whoever shows such a card. */
export const COMPARE_CARD_CSS = `
  /* Two by two under two names: before and after, the picture and the words. */
  .compare {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    background-color: var(--line);
  }

  .compare-head {
    background-color: var(--specify-background);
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
    font: 13px/18px var(--specify-font-family);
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
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    font: 14px/20px var(--specify-font-family);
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
    border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
    vertical-align: -1px;
  }
`;

type CardInput = {
  item: Pick<
    FeedbackItem,
    | "id"
    | "screenshotUrl"
    | "screenshotAfterUrl"
    | "currentState"
    | "suggestedChanges"
    | "metadata"
  >;
  /** The comment, or what names a Feedback without one. */
  says: string;
  labels: Labels;
  onSelect: () => void;
  onEnlarge: (pictures: ViewerPicture[], index: number) => void;
};

type Half = "before" | "after";

/** What the Reviewer selected, on a picture of this size. */
function selectionOf({ metadata }: CardInput["item"]) {
  const selection = metadata?.selection as
    | Partial<SelectionGeometry>
    | undefined;
  if (!selection?.viewport) return null;
  // Stored as it was sent, by this build or an older one.
  const { element, area } = selection as Partial<
    Record<"element" | "area", PictureBox>
  >;
  return { page: selection.viewport, box: element ?? area ?? null };
}

/** One half's values, the same lines in both halves so they can be compared. */
export function valueLines(
  changes: readonly SuggestedChange[],
  half: Half,
): { name: string; value: string }[] {
  const several = new Set(changes.map(({ label }) => label)).size > 1;
  return changes.flatMap((change) => {
    const words: ChangeWords = changeWords(change);
    const value = words[half];
    if (value === null) return [];
    // What was added or hidden names its element already.
    const named = several && change.kind !== "add" && change.kind !== "hide";
    const name = named ? `${change.label}: ${words.name}` : words.name;
    return [{ name, value }];
  });
}

/**
 * A comment as two by two: the picture before and after, and under them how it
 * is now and how it should be. Only the last of the four is always there.
 */
export function createCompareCard(
  document: Document,
  { item, says, labels, onSelect, onEnlarge }: CardInput,
) {
  function createNode(tag: string, className: string, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  const names = { before: labels.beforeChange, after: labels.afterChange };
  const urls = {
    before: item.screenshotUrl,
    after: item.screenshotAfterUrl ?? null,
  };
  const selection = selectionOf(item);

  function enlarge(half: Half) {
    const pictures = (["before", "after"] as const).flatMap((one) => {
      const url = urls[one];
      return url ? [{ url, name: names[one], half: one }] : [];
    });
    onEnlarge(
      pictures,
      pictures.findIndex((picture) => picture.half === half),
    );
  }

  function createPicture(half: Half) {
    const url = urls[half];
    if (!url) return createNode("div", "compare-none", labels.noPicture);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "compare-picture";
    button.setAttribute("aria-label", labels.enlargePicture(names[half]));
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";

    function place() {
      if (!image.naturalWidth) return;
      const natural = {
        width: image.naturalWidth,
        height: image.naturalHeight,
      };
      const spot = framePicture(
        selection?.page ?? natural,
        selection?.box ?? null,
        { width: button.clientWidth, height: button.clientHeight },
      );
      for (const [property, value] of Object.entries(spot)) {
        image.style.setProperty(property, `${value}px`);
      }
    }
    image.addEventListener("load", place);
    // Let go of with the card: nothing else holds the observer.
    new ResizeObserver(place).observe(button);
    // A site may forbid pictures from elsewhere: the card goes without one.
    image.addEventListener("error", () => {
      urls[half] = null;
      button.replaceWith(createPicture(half));
    });
    button.addEventListener("click", () => enlarge(half));
    image.referrerPolicy = REFERRER_POLICY;
    image.src = url;
    button.append(image);
    return button;
  }

  function createValues(half: Half) {
    const lines = valueLines(item.suggestedChanges ?? [], half);
    if (lines.length === 0) return null;
    const list = createNode("span", "compare-values");
    for (const { name, value } of lines.slice(0, VALUES_SHOWN)) {
      const line = createNode("span", "compare-value");
      line.append(createNode("span", "compare-value-name", name), " ");
      if (isColour(value)) {
        const swatch = createNode("i", "swatch");
        swatch.style.background = value;
        const colour = createNode("span", "compare-colour");
        colour.append(swatch, value);
        line.append(colour);
      } else {
        line.append(value);
      }
      list.append(line);
    }
    const rest = lines.length - VALUES_SHOWN;
    if (rest > 0) list.append(createNode("span", "compare-value", `+ ${rest}`));
    return list;
  }

  const textBefore = createNode("div", "compare-text");
  if (item.currentState) {
    textBefore.append(
      createNode("span", "compare-description", item.currentState),
    );
  }
  const valuesBefore = createValues("before");
  if (valuesBefore) textBefore.append(valuesBefore);

  const { title, description } = splitComment(says);
  const textAfter = document.createElement("button");
  textAfter.type = "button";
  textAfter.className = "compare-text list-item";
  textAfter.setAttribute("part", "list-item");
  textAfter.dataset.specifyFeedbackId = item.id;
  textAfter.append(createNode("span", "list-item-title", title));
  if (description) {
    // The space keeps the two apart when the card is read out as one name.
    textAfter.append(
      " ",
      createNode("span", "compare-description", description),
    );
  }
  const valuesAfter = createValues("after");
  if (valuesAfter) textAfter.append(" ", valuesAfter);
  textAfter.addEventListener("click", onSelect);

  const card = createNode("div", "compare");
  card.toggleAttribute("data-bare", !urls.before && !urls.after);
  card.append(
    createNode("span", "compare-head", names.before),
    createNode("span", "compare-head", names.after),
    createPicture("before"),
    createPicture("after"),
    textBefore,
    textAfter,
  );
  return card;
}
