import { splitComment } from "@fasterfixes/core";
import type {
  FeedbackItem,
  Labels,
  SelectionGeometry,
  WidgetPosition,
} from "@fasterfixes/core";

import { createIcon } from "./icons.js";
import { statusColor } from "./pins.js";

// Matches the `ff-list-exit-*` animations on `.list.closing`.
const LIST_EXIT_MS = 200;
const PAGE_SIZE = 10;
const BRANDING_URL = "https://faster-fixes.com?ref=widget";

type FeedbackListOptions = {
  labels: Labels;
  position: WidgetPosition;
  branding: boolean;
};

type FeedbackListActions = {
  onSelect: (item: FeedbackItem) => void;
  /** The close button, or a press beside the panel. */
  onClose: () => void;
};

export type FeedbackList = {
  /** The panel, without what dims the page behind it. */
  element: HTMLElement;
  backdrop: HTMLElement;
  /** Slides the panel in or out; the exit animation runs before it hides. */
  setOpen: (open: boolean) => void;
  /** Hides at once, without the exit animation. */
  close: () => void;
  readonly isOpen: boolean;
  render: (items: readonly FeedbackItem[]) => void;
  /** Focuses the card of a Feedback, or the close button when it has none. */
  focusRow: (id?: string) => void;
};

/** The items a list row is rendered for: resolved and closed only on request. */
export function listedFeedback(
  items: readonly FeedbackItem[],
  showResolved: boolean,
) {
  if (showResolved) return items;
  return items.filter(
    (item) => item.status !== "resolved" && item.status !== "closed",
  );
}

/**
 * What a card says: the note, else for a narrated Recording the Widget's own
 * fallback label with its duration. Never Feedback data from `labels`.
 */
export function rowLabel(
  item: FeedbackItem,
  labels: Pick<Labels, "narratedDuration" | "narratedFallbackTitle">,
) {
  if (item.comment || !item.narratedRecording) return item.comment;
  const seconds = Math.round(item.narratedRecording.durationMs / 1_000);
  return labels.narratedFallbackTitle(labels.narratedDuration(seconds));
}

/** The items of one page, newest first, with a page number that exists. */
export function pageOf(items: readonly FeedbackItem[], wanted: number) {
  const last = Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1);
  const index = Math.min(Math.max(wanted, 0), last);
  const from = index * PAGE_SIZE;
  return {
    index,
    from,
    isLast: index === last,
    items: items.slice(from, from + PAGE_SIZE),
  };
}

/** The page a row names: the URL's path and query, or the raw value if unparsable. */
export function pagePath(pageUrl: string) {
  try {
    const { pathname, search } = new URL(pageUrl);
    return `${pathname}${search}`;
  } catch {
    return pageUrl;
  }
}

const timeFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** Where a cropped Screenshot is cut, so the clicked element stays in it. */
function focusOf({ clickY, metadata }: FeedbackItem) {
  const selection = metadata?.selection as
    | Partial<SelectionGeometry>
    | undefined;
  const height = selection?.viewport?.height;
  if (clickY === null || !height) return "50% 50%";
  const share = Math.min(Math.max(clickY / height, 0), 1);
  return `50% ${Math.round(share * 100)}%`;
}

/**
 * Every Feedback item of the Project on a timeline, newest first, in a panel
 * that slides over the page. Resolved and closed items are hidden until the
 * Reviewer asks for them.
 */
export function createFeedbackList(
  document: Document,
  { labels, position, branding }: FeedbackListOptions,
  { onSelect, onClose }: FeedbackListActions,
): FeedbackList {
  function createNode(tag: string, className: string, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function createListButton(text: string, onClick: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "list-button";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
  }

  const backdrop = createNode("div", "list-backdrop");
  backdrop.hidden = true;
  backdrop.addEventListener("click", onClose);

  const panel = createNode("div", "list");
  panel.setAttribute("part", "list");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", labels.feedbackListTitle);
  // Slides in from the screen edge the Widget is anchored to.
  panel.dataset.from = position.includes("right") ? "right" : "left";
  panel.hidden = true;

  const toggle = createListButton(labels.showResolved, () => {
    showResolved = !showResolved;
    page = 0;
    update();
  });
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "icon-action";
  closeButton.setAttribute("aria-label", labels.hideFeedbackList);
  closeButton.append(createIcon(document, "close", 18));
  closeButton.addEventListener("click", onClose);
  const header = createNode("div", "list-header");
  header.append(
    createNode("span", "list-title", labels.feedbackListTitle),
    toggle,
    closeButton,
  );

  const entries = createNode("ol", "timeline");
  const empty = createNode("p", "list-empty", labels.emptyList);

  const range = createNode("span", "list-range");
  range.setAttribute("role", "status");
  const previous = createListButton(labels.previousPage, () =>
    turnTo(page - 1),
  );
  const next = createListButton(labels.nextPage, () => turnTo(page + 1));
  const pager = createNode("div", "list-pager");
  pager.append(range, previous, next);

  panel.append(header, entries, empty, pager);

  if (branding) {
    const footer = createNode("div", "list-footer");
    const link = document.createElement("a");
    link.href = BRANDING_URL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = labels.brandingLink;
    footer.appendChild(link);
    panel.appendChild(footer);
  }

  let items: readonly FeedbackItem[] = [];
  let showResolved = false;
  let page = 0;
  let open = false;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function createImage(item: FeedbackItem, url: string) {
    const image = document.createElement("img");
    image.className = "list-item-image";
    image.alt = "";
    image.loading = "lazy";
    image.style.objectPosition = focusOf(item);
    // A site may forbid pictures from elsewhere: the card goes without one.
    image.addEventListener("error", () => image.remove());
    image.src = url;
    return image;
  }

  function createEntry(item: FeedbackItem) {
    const dot = createNode("span", "status-dot");
    dot.style.backgroundColor = statusColor(item.status);
    dot.dataset.status = item.status;

    const when = createNode("div", "timeline-when");
    const time = document.createElement("time");
    time.dateTime = item.createdAt;
    time.textContent = timeFormat.format(new Date(item.createdAt));
    when.append(
      time,
      createNode("span", "timeline-page", pagePath(item.pageUrl)),
    );

    const { title, description } = splitComment(rowLabel(item, labels));
    const text = createNode("span", "list-item-text");
    text.append(createNode("span", "list-item-title", title));
    if (description) {
      // The space keeps the two apart when the card is read out as one name.
      text.append(
        " ",
        createNode("span", "list-item-description", description),
      );
    }

    const card = document.createElement("button");
    card.type = "button";
    card.className = "list-item";
    card.setAttribute("part", "list-item");
    card.dataset.ffFeedbackId = item.id;
    if (item.screenshotUrl) card.append(createImage(item, item.screenshotUrl));
    card.append(text);
    card.addEventListener("click", () => onSelect(item));

    const entry = createNode("li", "timeline-entry");
    entry.append(dot, when, card);
    return entry;
  }

  // Each load signs the picture addresses again. A card that says the same
  // keeps its picture, its focus and its place.
  let shown = new Map<string, { says: string; entry: HTMLElement }>();

  function entryFor(item: FeedbackItem) {
    const says = JSON.stringify([
      item.comment,
      item.status,
      item.screenshotUrl !== null,
    ]);
    const known = shown.get(item.id);
    return known?.says === says ? known : { says, entry: createEntry(item) };
  }

  function findCard(id: string | undefined) {
    return Array.from(
      entries.querySelectorAll<HTMLButtonElement>("button.list-item"),
    ).find((button) => button.dataset.ffFeedbackId === id);
  }

  function update() {
    toggle.textContent = showResolved
      ? labels.hideResolved
      : labels.showResolved;
    toggle.setAttribute("aria-pressed", String(showResolved));
    const root = entries.getRootNode() as ShadowRoot | Document;
    const focused = root.activeElement;
    const focusedId =
      focused instanceof HTMLElement && entries.contains(focused)
        ? focused.dataset.ffFeedbackId
        : undefined;

    const listed = listedFeedback(items, showResolved);
    const current = pageOf(listed, page);
    page = current.index;
    shown = new Map(current.items.map((item) => [item.id, entryFor(item)]));
    const nodes = [...shown.values()].map(({ entry }) => entry);
    const isSame =
      nodes.length === entries.children.length &&
      nodes.every((node, index) => node === entries.children[index]);
    if (!isSame) entries.replaceChildren(...nodes);

    entries.hidden = listed.length === 0;
    empty.hidden = listed.length > 0;
    pager.hidden = listed.length <= PAGE_SIZE;
    range.textContent = labels.listRange(
      current.from + 1,
      current.from + current.items.length,
      listed.length,
    );
    previous.disabled = page === 0;
    next.disabled = current.isLast;
    // A reload after an edit rebuilds the card: the focus stays on it.
    if (focusedId && !isSame) findCard(focusedId)?.focus();
  }

  function turnTo(wanted: number) {
    page = wanted;
    update();
    entries.scrollTop = 0;
  }

  function clearCloseTimer() {
    if (closeTimer !== null) clearTimeout(closeTimer);
    closeTimer = null;
  }

  function close() {
    clearCloseTimer();
    open = false;
    for (const part of [panel, backdrop]) {
      part.hidden = true;
      part.classList.remove("closing");
    }
  }

  update();

  return {
    element: panel,
    backdrop,
    setOpen(wanted) {
      if (wanted === open) return;
      clearCloseTimer();
      open = wanted;
      for (const part of [panel, backdrop]) {
        part.classList.toggle("closing", !wanted);
        if (wanted) part.hidden = false;
      }
      if (!wanted) closeTimer = setTimeout(close, LIST_EXIT_MS);
    },
    close,
    get isOpen() {
      return open;
    },
    render(loaded) {
      items = loaded;
      update();
    },
    focusRow(id) {
      (findCard(id) ?? closeButton).focus();
    },
  };
}
