import { isSamePage, splitComment } from "@workspace/widget-core";
import type { FeedbackItem } from "@workspace/widget-core";
import {
  hasOpenPin,
  numberPins,
  resolveTarget,
} from "@workspace/widget/internal";
import { SuggestedChangeSchema } from "@workspace/voice-protocol";

import { MADE_ON } from "./feedback.js";
import { isButtonLink } from "./link-guard.js";
import { withoutReplaced } from "./replaced.js";
import type { Trials } from "./trials.js";
import { pressedPart } from "./user-press.js";
import { ROUTER_PATIENCE_MS } from "./view.js";
import type { View } from "./view.js";

const LOOK_EVERY_MS = 150;
/** A page that renders late brings its last parts in within this time. */
const PATIENCE_MS = 10_000;
/** A site that keeps drawing a part anew wins in the end. */
const MAX_REPAIRS = 5;

/** A comment with a flag on the page of the copy, and the element it is about. */
export type FlaggedComment = {
  item: FeedbackItem;
  number: number;
  target: Element | null;
};

type CompiledInput = {
  view: View;
  trials: Trials;
  /** Everything on the board. */
  items: () => readonly FeedbackItem[];
};

/** Next.js shows a page before React has taken it over. */
function waitsForReact(page: Document) {
  const view = page.defaultView;
  return Boolean(view && ("__next_f" in view || "__NEXT_DATA__" in view));
}

const isTakenOver = (element: Element) =>
  Object.keys(element).some((key) => key.startsWith("__reactFiber$"));

/** Whether the site's own code answers to this element by now. */
export const isAlive = (element: Element) =>
  !waitsForReact(element.ownerDocument) || isTakenOver(element);

function changesOf({ suggestedChanges }: FeedbackItem) {
  return (suggestedChanges ?? []).flatMap((change) => {
    const { data } = SuggestedChangeSchema.safeParse(change);
    return data ? [data] : [];
  });
}

function madeOn({ metadata }: FeedbackItem) {
  const ids = metadata?.[MADE_ON];
  return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
}

/**
 * The one rule for what the copy shows of the board. Once the team has answered
 * a comment in any way, the page there is the site's own again.
 */
export function isOnCopy(item: FeedbackItem) {
  return hasOpenPin(item) && item.status === "new";
}

/**
 * Shows every New comment of a page on the assistant's copy of it at once, with
 * its flag and its changes. Both leave the copy when the comment leaves New.
 */
export function createCompiled({ view, trials, items }: CompiledInput) {
  let isShown = false;
  let flagged: FlaggedComment[] = [];
  let replaced = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  /** On the board already, but not on the list that was read before that. */
  let awaited: { id: string; until: number } | null = null;
  let leaving: string | null = null;
  /** Comments whose element is gone from the live site. */
  const lost = new Set<string>();
  let shown = {
    page: null as Document | null,
    url: "",
    since: 0,
    repairs: 0,
    hasLeft: false,
  };

  /** Those with a pin on the User's own page, whose numbers count here too. */
  function pinnedOn(url: string) {
    return items()
      .filter((item) => hasOpenPin(item) && isSamePage(item.pageUrl, url))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /** Answers whether the page has changed. */
  function showChanges(page: Document, open: FeedbackItem[], now: number) {
    const isLate = now - shown.since > PATIENCE_MS;
    const mustWait = !isLate && waitsForReact(page);
    const isReady = (element: Element) => !mustWait || isTakenOver(element);
    const all = isShown
      ? open.flatMap((item) => {
          const changes = changesOf(item);
          return changes.length > 0
            ? [{ id: item.id, changes, madeOn: madeOn(item) }]
            : [];
        })
      : [];
    const wanted = withoutReplaced(all);
    replaced = all.length - wanted.length;
    const { saved } = trials;
    const isBroken =
      !trials.isTrying && saved.isBroken && shown.repairs < MAX_REPAIRS;
    const isWhole =
      saved.isOf(wanted) && !isBroken && !saved.canFindMore(page, isReady);
    if (isWhole) return false;
    if (isBroken) shown.repairs += 1;
    // One that a newer one replaces makes room for it once nothing is tried.
    return saved.show(page, trials.isTrying ? all : wanted, isReady);
  }

  /** Finds what the comments are about, on the page as they knew it. */
  function showFlags(
    page: Document,
    open: FeedbackItem[],
    numbers: ReturnType<typeof numberPins>,
    isNew: boolean,
  ) {
    if (isNew) lost.clear();
    const known = new Map(flagged.map(({ item, target }) => [item.id, target]));
    const keep = (item: FeedbackItem) => {
      const target = known.get(item.id);
      return target?.isConnected ? target : null;
    };
    const isFoundLate = open.some(
      (item) => !lost.has(item.id) && !keep(item) && resolveTarget(item, page),
    );
    const targets = new Map(
      isNew || isFoundLate
        ? trials.onLive(() =>
            open.map((item) => [item.id, resolveTarget(item, page)] as const),
          )
        : open.map((item) => [item.id, keep(item)] as const),
    );
    flagged = open.map((item) => ({
      item,
      number: numbers.get(item.id) ?? 0,
      target: targets.get(item.id) ?? null,
    }));
    if (!isFoundLate) return;
    for (const { item, target } of flagged) if (!target) lost.add(item.id);
  }

  function sync() {
    const page = view.loaded;
    if (!page || page.readyState === "loading") return;
    const { URL: url } = page;
    if (leaving === url && page === shown.page) return;
    const now = performance.now();
    if (awaited) {
      const isListed = items().some(({ id }) => id === awaited?.id);
      if (!isListed && now < awaited.until) return;
      awaited = null;
    }
    const isNewPage = page !== shown.page || url !== shown.url;
    if (isNewPage) {
      // What was done to the last document went with it.
      if (page !== shown.page) trials.saved.show(page, []);
      leaving = null;
      flagged = [];
      shown = { page, url, since: now, repairs: 0, hasLeft: false };
    }
    const pinned = pinnedOn(url);
    const open = pinned.filter(isOnCopy);
    shown.hasLeft ||= flagged.some(
      ({ item }) => !open.some(({ id }) => id === item.id),
    );
    const hasChanged = showChanges(page, open, now);
    showFlags(page, open, numberPins(pinned), isNewPage || hasChanged);
    // A new load would take what is tried along.
    if (!shown.hasLeft || trials.isTrying) return;
    shown.hasLeft = false;
    if (trials.saved.isTorn) view.reload();
  }

  /** The page as the site knows it, whose own code is about to leave it. */
  function leave() {
    const page = view.loaded;
    if (!page) return;
    trials.saved.show(page, []);
    leaving = page.URL;
  }

  /** It did not leave after all. */
  function stay() {
    leaving = null;
    sync();
  }

  return {
    sync,
    /** Whether the copy shows the changes of the comments, or the live site. */
    setShown(next: boolean) {
      if (next === isShown) return;
      isShown = next;
      clearInterval(timer);
      if (next) timer = setInterval(sync, LOOK_EVERY_MS);
      sync();
    },
    get flagged(): readonly FlaggedComment[] {
      return flagged;
    },
    /** The titles of the comments of which something can be seen. */
    get titles() {
      return trials.saved.seen.flatMap((id) => {
        const item = items().find((one) => one.id === id);
        return item ? [splitComment(item.comment).title] : [];
      });
    },
    /** How many are not to be seen, since a newer one takes their place. */
    get replaced() {
      return replaced + trials.saved.covered;
    },
    /** What is tried now has become this comment, and stays. */
    keep(id: string) {
      trials.keep(id);
      awaited = { id, until: performance.now() + PATIENCE_MS };
    },
    leave,
    stay,
    /**
     * The User presses something: the site's own code is to find the page as it
     * knows it, and the changes are back before the next frame is drawn. After
     * a link they wait for the next page, which a router takes a while to bring.
     */
    makeWay(pressed: Element) {
      // Without the changes it would be gone, and the press with it.
      if (trials.isAdded(pressed)) return;
      const page = pressed.ownerDocument;
      // Words of a change that were just selected would be let go.
      if (!page.getSelection()?.isCollapsed && !pressedPart(pressed)) return;
      const { activeElement: focused } = page;
      leave();
      // Moved along with what is around it, a field lets go of the keyboard.
      const isLost = page.activeElement !== focused;
      shown.repairs = 0;
      const link = pressed.closest("a[href]");
      if (link && !isButtonLink(link)) {
        setTimeout(stay, ROUTER_PATIENCE_MS);
        return;
      }
      requestAnimationFrame(() => {
        stay();
        if (!isLost || page.activeElement !== page.body) return;
        (focused as HTMLElement | null)?.focus({ preventScroll: true });
      });
    },
    destroy() {
      clearInterval(timer);
    },
  };
}

export type Compiled = ReturnType<typeof createCompiled>;
