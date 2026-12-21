import type { FeedbackItem } from "@workspace/widget-core";
import {
  FEEDBACK_ADDED_EVENT,
  withoutAccessParam,
} from "@workspace/widget-core";
import { resolveTarget } from "@workspace/widget/internal";
import type { HostedWidget } from "@workspace/widget/internal";

import { SPECTATOR_BAR } from "../layout.js";
import type { Launcher } from "../menu.js";
import { isSamePage } from "../page-url.js";
import { createCompiled } from "./compiled.js";
import type { Compiled } from "./compiled.js";
import { createElementRefs } from "./element-refs.js";
import { createFlags } from "./flags.js";
import { createHighlight } from "./highlight.js";
import { spotOf } from "./page-spot.js";
import { findScroller } from "./scrolling.js";
import { createTrials } from "./trials.js";
import { createView } from "./view.js";

const OPEN_TIMEOUT_MS = 20_000;
/** Somebody else may finish a comment, or write one, while the User looks on. */
const REFRESH_EVERY_MS = 30_000;
/** With less of it in sight, an element counts as scrolled away. */
const IN_SIGHT = 24;
/** Long enough for the page to scroll to where it is sent. */
const AWAY_AFTER_MS = 400;
const GLIDE_MS = 900;
/** What a page needs at most to bring in the first change. */
const SEEK_FOR_MS = 5000;

type SpectatorInput = {
  container: ShadowRoot;
  url: string;
  launcher: Launcher;
  widget: HostedWidget;
  /** The User has had enough of it. */
  onOff: () => void;
};

type Listener = {
  onPage: (url: string) => void;
  onToggle: (isOn: boolean) => void;
};

/** A comment without a change of its own only has a flag. */
function summaryOf({ titles, replaced }: Compiled, isTrying: boolean) {
  const count = titles.length + (isTrying ? 1 : 0);
  if (count === 0) return "No changes yet";
  const changes = count === 1 ? "1 change" : `${count} changes`;
  if (replaced === 0) return changes;
  const newer = replaced === 1 ? "a newer one" : "newer ones";
  return `${changes}, ${replaced} replaced by ${newer}`;
}

function distanceFrom(element: Element, height: number) {
  const {
    top,
    bottom,
    width,
    height: length,
  } = element.getBoundingClientRect();
  if (width === 0 || length === 0) return null;
  if (bottom < Math.min(IN_SIGHT, length)) return -bottom + IN_SIGHT;
  return top > height - Math.min(IN_SIGHT, length)
    ? top - height + IN_SIGHT
    : 0;
}

/**
 * The assistant's copy of the site as the User can watch it: with every open
 * comment of the page done at once, and what is being tried on top. It works
 * without a conversation, and one that starts takes it over as it is.
 */
export function createSpectator({
  container,
  url,
  launcher,
  widget,
  onOff,
}: SpectatorInput) {
  const refs = createElementRefs();
  const trials = createTrials();
  const listeners = new Set<Listener>();
  const listening = new AbortController();
  const view = createView({
    container,
    url,
    refs,
    onPage(next) {
      for (const { onPage } of listeners) onPage(next);
    },
  });
  const highlight = createHighlight({
    container,
    view,
    locate: (element) =>
      trials.isAdded(element)
        ? null
        : trials.onLive(() => spotOf(element, view.info.url)),
  });
  const compiled = createCompiled({
    view,
    trials,
    items: () => widget.feedbackItems,
  });
  const flags = createFlags({
    container,
    view,
    flagged: () => compiled.flagged,
    openComment: widget.openComment,
  });

  let isOn = false;
  let isHeld = false;
  let isReady = false;
  let isDeveloperBusy = false;
  let frame = 0;
  let refreshTimer: ReturnType<typeof setInterval> | undefined;
  let isAway = false;
  /** When something that changed was last in sight. */
  let seenAt = 0;
  let glidingUntil = 0;
  let seekUntil = 0;
  /** Where the User was when the assistant last chose another page by itself. */
  let movedFrom: string | null = null;

  /** What there is to follow: the live edit, or else every change there is. */
  function subjects() {
    const { held } = highlight;
    if (held) return [held];
    return [
      ...trials.saved.elements(),
      ...compiled.flagged.flatMap(({ target }) => target ?? []),
    ];
  }

  function nearest() {
    const height = window.innerHeight - SPECTATOR_BAR;
    const reachable = subjects().flatMap((element) => {
      const distance = distanceFrom(element, height);
      return distance === null ? [] : [{ element, distance }];
    });
    return reachable.sort((a, b) => a.distance - b.distance)[0] ?? null;
  }

  function showState() {
    if (view.mode === "shared_page") launcher.setSpectate("unavailable");
    else if (!isOn) launcher.setSpectate("off");
    else if (!isReady) launcher.setSpectate("opening");
    else launcher.setSpectate(isAway ? "away" : "on");
  }

  function lookForChanges(now: number) {
    const next = nearest();
    const isInSight = next === null || next.distance === 0;
    if (next && now < seekUntil) {
      seekUntil = 0;
      if (!isInSight) follow();
    }
    if (isInSight || now < glidingUntil) seenAt = now;
    // Not while the assistant is on its way from one element to the next.
    isAway = now - seenAt > AWAY_AFTER_MS;
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    flags.draw();
    lookForChanges(now);
    view.setSummary(summaryOf(compiled, trials.isTrying));
    showState();
  }

  function follow() {
    const next = nearest();
    if (!next) return;
    glidingUntil = performance.now() + GLIDE_MS;
    isAway = false;
    view.goTo(next.element);
  }

  const refresh = () => {
    if (document.visibilityState === "visible") {
      window.dispatchEvent(new Event(FEEDBACK_ADDED_EVENT));
    }
  };

  function setOn(next: boolean) {
    const wanted = next && view.mode === "own_view";
    if (wanted === isOn) return;
    isOn = wanted;
    view.setSpectating(isOn);
    compiled.setShown(isOn || isHeld);
    cancelAnimationFrame(frame);
    clearInterval(refreshTimer);
    seekUntil = 0;
    isAway = false;
    if (isOn) {
      seenAt = performance.now();
      frame = requestAnimationFrame(draw);
      refreshTimer = setInterval(refresh, REFRESH_EVERY_MS);
      refresh();
    } else {
      flags.close();
    }
    showState();
    for (const { onToggle } of listeners) onToggle(isOn);
    if (!isOn) onOff();
  }

  async function open(target: URL, timeoutMs: number, link?: Element) {
    highlight.clear();
    compiled.leave();
    try {
      return await view.open(target, timeoutMs, link);
    } finally {
      compiled.stay();
    }
  }

  /** Whether the copy may be taken to another place for the User. */
  const isFree = () => isOn && !isDeveloperBusy && !trials.isTrying;

  /** Shows the User the page they are on, where they are on it. */
  async function comeToUser() {
    await view.ready;
    if (!isFree()) return;
    const userUrl = withoutAccessParam(window.location.href);
    // The assistant is elsewhere for a reason, such as having been asked to.
    if (movedFrom === userUrl) return;
    if (!isSamePage(userUrl, view.info.url)) {
      await open(new URL(userUrl), OPEN_TIMEOUT_MS).catch(() => undefined);
    }
    if (!isFree() || !view.loaded) return;
    if (!highlight.held) {
      findScroller(view.loaded).scrollTo({
        top: findScroller(document).scrollTop,
        behavior: "instant",
      });
    }
    seekUntil = performance.now() + SEEK_FOR_MS;
  }

  /** Goes to what a comment on the list is about, and opens the comment. */
  async function goToComment(item: FeedbackItem) {
    await view.ready;
    if (!isSamePage(item.pageUrl, view.info.url)) {
      await open(new URL(item.pageUrl), OPEN_TIMEOUT_MS);
    }
    const find = () =>
      compiled.flagged.find((one) => one.item.id === item.id)?.target ?? null;
    const page = view.loaded;
    if (!page) return;
    const until = performance.now() + SEEK_FOR_MS;
    while (isOn && !find() && performance.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      // A finished one has no flag, and is only gone to.
      if (!compiled.flagged.some((one) => one.item.id === item.id)) break;
    }
    const target = find() ?? resolveTarget(item, page);
    if (!isOn || !target) return;
    seekUntil = 0;
    glidingUntil = performance.now() + GLIDE_MS;
    view.goTo(target);
    flags.open(item.id);
  }

  // A User who looks around themselves is not taken anywhere.
  for (const type of ["wheel", "touchmove", "keydown"]) {
    window.addEventListener(type, () => (seekUntil = 0), {
      capture: true,
      passive: true,
      signal: listening.signal,
    });
  }
  window.addEventListener("focus", () => isOn && refresh(), {
    signal: listening.signal,
  });
  const unsubscribe = widget.subscribe(compiled.sync);
  const ready = view.ready.then(() => {
    isReady = true;
    if (view.mode === "shared_page") setOn(false);
    compiled.sync();
    showState();
  });

  return {
    view,
    refs,
    trials,
    highlight,
    ready,
    get isOn() {
      return isOn;
    },
    /** One button for three states: not watching, watching, and looked away. */
    press() {
      if (!isOn) {
        setOn(true);
        void comeToUser();
      } else if (isAway) {
        follow();
      } else {
        setOn(false);
      }
    },
    /** Shows what is being edited, where it is. */
    turnOn: () => setOn(true),
    turnOff: () => setOn(false),
    follow,
    /** Answers false when the Widget is to show the comment itself. */
    showComment(item: FeedbackItem) {
      if (!isOn) return false;
      const here = view.loaded?.URL;
      const isHere = here !== undefined && isSamePage(item.pageUrl, here);
      if (trials.isTrying && !isHere) {
        setOn(false);
        return false;
      }
      goToComment(item).catch((error: unknown) => {
        console.warn("[specify] the comment could not be shown:", error);
      });
      return true;
    },
    /** Opens another page in the copy, as the assistant wants it. */
    async open(target: URL, timeoutMs: number, link?: Element) {
      const info = await open(target, timeoutMs, link);
      movedFrom = withoutAccessParam(window.location.href);
      return info;
    },
    setDeveloperBusy(busy: boolean) {
      isDeveloperBusy = busy;
    },
    /**
     * Keeps the changes of the comments on a copy nobody watches, while new
     * ones are made on top. Without that, it is the site as everyone has it.
     */
    hold(held: boolean) {
      isHeld = held;
      compiled.setShown(isOn || isHeld);
    },
    /** What is tried now has become this comment. */
    keep: compiled.keep,
    /** The comments whose changes can be seen on the copy. */
    get titles() {
      return compiled.titles;
    },
    follows(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      listeners.clear();
      cancelAnimationFrame(frame);
      clearInterval(refreshTimer);
      listening.abort();
      unsubscribe();
      flags.destroy();
      compiled.destroy();
      highlight.destroy();
      view.destroy();
      launcher.setSpectate("off");
    },
  };
}

export type Spectator = ReturnType<typeof createSpectator>;
