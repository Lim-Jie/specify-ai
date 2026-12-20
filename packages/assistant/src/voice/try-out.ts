import type { TrialEdit } from "@workspace/voice-protocol";

import { briefChanges } from "./brief-changes.js";
import { capturePage } from "./capture.js";
import { createColourBox } from "./colour-box.js";
import type { createDrafts } from "./drafts.js";
import type { ElementRefs } from "./element-refs.js";
import { coreOf } from "./element-text.js";
import { labelOf, summarize } from "./element-summary.js";
import { describeSubject } from "./feedback.js";
import type { CommentSubject } from "./feedback.js";
import type { Highlight } from "./highlight.js";
import { inspectElement } from "./inspect.js";
import { spotOf } from "./page-spot.js";
import type { PageSpot } from "./page-spot.js";
import { placeBeside } from "./place-beside.js";
import { PageError } from "./rpc-reply.js";
import { createSuggestions } from "./suggestion.js";
import { createTrials } from "./trials.js";
import type { View } from "./view.js";

type TryOutInput = {
  container: ShadowRoot;
  view: View;
  refs: ElementRefs;
  highlight: Highlight;
  drafts: ReturnType<typeof createDrafts<CommentSubject>>;
  isPictureFocused: () => boolean;
  /** Something was tried, taken back or cleared. */
  onChange: () => void;
  /** The User took back by hand all that the open draft was about. */
  onWithdrawn: (draftId: string) => void;
};

/** A drag over the colours is one choice, and each picture takes a moment. */
const PICK_PAUSE_MS = 500;

type Tried = { element: Element; kind: TrialEdit["kind"] };

/** A whole list item was added or moved, for the sake of what is in it. */
function subjectOf({ element, kind }: Tried) {
  return kind === "add" || kind === "move" ? coreOf(element) : element;
}

/**
 * Changes tried on the assistant's copy of the page: seen in the Spectator
 * view, put right by hand or by voice, and sent along with a comment as before
 * and after.
 */
export function createTryOut({
  container,
  view,
  refs,
  highlight,
  drafts,
  isPictureFocused,
  onChange,
  onWithdrawn,
}: TryOutInput) {
  const trials = createTrials();
  const suggestions = createSuggestions({
    container,
    trials,
    isPictureFocused,
  });
  let pickTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let isOnShow = false;
  let spot: PageSpot | null = null;

  const box = createColourBox({
    onPick(element, property, value) {
      trials.pick(element, property, value);
      clearTimeout(pickTimer);
      pickTimer = setTimeout(settle, PICK_PAUSE_MS);
    },
    onPicked: settle,
    onUndo() {
      settle();
      const draft = drafts.current;
      const wasOpen = draft?.status === "open" && draft.subject.suggestion;
      if (undo("last").length === 0 && wasOpen) onWithdrawn(draft.id);
    },
  });
  view.layer.append(box.element);

  function requireCopy() {
    if (view.mode === "own_view") return;
    throw new PageError(
      "not_framed",
      "This site can't be opened in a second view, so nothing can be tried on it. Write the change as a comment instead.",
    );
  }

  function follow() {
    frame = 0;
    const { subject } = box;
    if (!subject) return;
    if (!subject.isConnected) {
      showBox(null);
      return;
    }
    if (view.isSpectating) {
      const { clientWidth: width, clientHeight: height } = view.layer;
      const at = subject.getBoundingClientRect();
      // It goes with its element when the User scrolls away.
      const isInSight = at.bottom > 0 && at.top < height;
      box.element.style.visibility = isInSight ? "" : "hidden";
      const place = placeBeside(
        at,
        {
          width: box.element.offsetWidth,
          height: box.element.offsetHeight,
        },
        { width, height },
      );
      box.element.style.transform = `translate(${Math.round(place.left)}px, ${Math.round(place.top)}px)`;
    }
    frame = requestAnimationFrame(follow);
  }

  function showBox(element: Element | null) {
    box.show(element);
    if (box.subject && !frame) frame = requestAnimationFrame(follow);
  }

  /** The element, or what stands beside it when it is not on the live site. */
  function onLiveSite(element: Element | null) {
    const added = trials
      .elements(view.page)
      .flatMap((one) => (one.kind === "add" ? [one.element] : []));
    let live = element;
    for (;;) {
      const root = added.find((one) => one.contains(live));
      if (!root || !live) return live;
      live = root.previousElementSibling ?? root.parentElement;
    }
  }

  /** Everything about a comment on `element`, with what is on show. */
  function describe(
    element: Element | null,
    said: CommentSubject["said"],
  ): CommentSubject {
    const { page, info } = view;
    const suggestion = suggestions.make(page, element);
    return {
      // The developers find the element on the site as it is.
      ...trials.onOriginal(() => ({
        ...describeSubject(info.url, element, suggestion?.band),
        element: element && summarize(element, refs),
      })),
      target: element,
      said,
      suggestion,
      screenshot:
        suggestion?.before ??
        capturePage({ page, element, container, shade: isPictureFocused() }),
    };
  }

  /** Brings the open draft up to date with what is on show. */
  function revise() {
    const draft = drafts.current;
    if (draft?.status !== "open" || !draft.subject.suggestion) return;
    const { target, said, data } = draft.subject;
    if (data.pageUrl !== view.info.url) return;
    if (trials.list(view.page).length === 0) drafts.discard(draft.id);
    else drafts.revise(describe(target, said));
  }

  /** What the User picked last reaches the draft. */
  function settle() {
    if (pickTimer === undefined) return;
    clearTimeout(pickTimer);
    pickTimer = undefined;
    revise();
  }

  function undo(which: "last" | "all") {
    trials.undo(which);
    const left = trials.elements(view.page);
    const subject = left.find(
      ({ element, kind }) => kind !== "hide" && element.isConnected,
    );
    const isStillThere = left.length > 0 && box.subject?.isConnected;
    const next = subject ? subjectOf(subject) : null;
    showBox(isStillThere ? box.subject : next);
    if (!box.subject) highlight.clear();
    revise();
    showSpot();
    return briefChanges(trials.list(view.page));
  }

  /** What a comment is about when nobody names an element. */
  const firstChanged = () =>
    onLiveSite(trials.elements(view.page)[0]?.element ?? null);

  function showSpot() {
    isOnShow = trials.elements(view.page).length > 0;
    const element = firstChanged();
    spot = element && trials.onOriginal(() => spotOf(element, view.info.url));
    onChange();
  }

  return {
    describe,
    hasChanges: () => trials.elements(view.page).length > 0,
    /** Whether the User would see something new, kept for when no page is in. */
    get isOnShow() {
      return isOnShow;
    },
    /** Where in the User's own page the live edit would be, if it has that. */
    get spot() {
      return spot;
    },
    /** What is on show, in short. */
    changes() {
      settle();
      return briefChanges(trials.list(view.page));
    },
    firstChanged,
    onLiveSite,
    inspect(element: Element) {
      requireCopy();
      // By the time the Developer has an idea, the picture before it is made.
      void suggestions.prepare(view.page);
      return inspectElement(element, refs);
    },
    /** Takes the picture of the page as it is. */
    async prepare() {
      requireCopy();
      await suggestions.prepare(view.page);
    },
    try(edits: readonly TrialEdit[], find: (ref: string) => Element) {
      settle();
      const done = trials.try(edits, view.page, find);
      const [first = null] = [
        ...done.filter(({ kind }) => kind !== "hide"),
        ...done,
      ];
      const shown = first && subjectOf(first);
      if (shown) highlight.showInView(shown, labelOf(shown));
      showBox(first?.kind === "hide" ? null : shown);
      revise();
      showSpot();
      return {
        subject: first?.element ?? null,
        changes: briefChanges(trials.list(view.page)),
        added: done.flatMap(({ element, kind }) =>
          kind === "add" ? [summarize(element, refs)] : [],
        ),
      };
    },
    undo(which: "last" | "all") {
      settle();
      return undo(which);
    },
    settle,
    /** The page looks as it does for everyone again. */
    clear() {
      clearTimeout(pickTimer);
      pickTimer = undefined;
      trials.undo("all");
      suggestions.forget();
      showBox(null);
      isOnShow = false;
      spot = null;
      onChange();
    },
    destroy() {
      clearTimeout(pickTimer);
      cancelAnimationFrame(frame);
      box.element.remove();
    },
  };
}

export type TryOut = ReturnType<typeof createTryOut>;
