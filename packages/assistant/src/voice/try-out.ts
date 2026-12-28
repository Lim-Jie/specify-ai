import { redactPageUrl } from "@workspace/widget-core";
import type { SuggestedChange, TrialEdit } from "@workspace/voice-protocol";

import { briefChanges } from "./brief-changes.js";
import { capturePage } from "./capture.js";
import { createColourBox } from "./colour-box.js";
import type { createDrafts } from "./drafts.js";
import { coreOf } from "./element-text.js";
import { labelOf, summarize } from "./element-summary.js";
import { describeSubject, readSelection } from "./feedback.js";
import type { CommentSubject } from "./feedback.js";
import { inspectElement } from "./inspect.js";
import { placeBeside } from "./place-beside.js";
import { PageError } from "./rpc-reply.js";
import type { Spectator } from "./spectator.js";
import { createSuggestions } from "./suggestion.js";

type TryOutInput = {
  container: ShadowRoot;
  spectator: Spectator;
  drafts: ReturnType<typeof createDrafts<CommentSubject>>;
  isPictureFocused: () => boolean;
  /** The User took back by hand all that the open draft was about. */
  onWithdrawn: (draftId: string) => void;
};

/** A drag over the colours is one choice, and each picture takes a moment. */
const PICK_PAUSE_MS = 500;

type Tried = { element: Element; kind: SuggestedChange["kind"] };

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
  spectator,
  drafts,
  isPictureFocused,
  onWithdrawn,
}: TryOutInput) {
  const { view, refs, highlight, trials } = spectator;
  const suggestions = createSuggestions({
    container,
    trials,
    isPictureFocused,
  });
  let pickTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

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
    let live = element;
    while (live && trials.isAdded(live)) {
      live = live.previousElementSibling ?? live.parentElement;
    }
    return live;
  }

  /** Everything about a comment on `element`, with what is on show. */
  function describe(
    element: Element | null,
    said: CommentSubject["said"],
  ): CommentSubject {
    const { page, info } = view;
    const suggestion = suggestions.make(page, element);
    const selection = suggestion
      ? suggestion.onBefore(() => readSelection(element, suggestion.band))
      : readSelection(element, null);
    return {
      selection,
      // The developers find the element on the site as it is.
      ...trials.onLive(() => ({
        data: describeSubject(info.url, element, selection),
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
    if (data.pageUrl !== redactPageUrl(view.info.url)) return;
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
    return briefChanges(trials.list(view.page));
  }

  /** What a comment is about when nobody names an element. */
  const firstChanged = () =>
    onLiveSite(trials.elements(view.page)[0]?.element ?? null);

  /** Everyone's earlier changes are on the copy, to build the next one on. */
  function requireBase() {
    requireCopy();
    spectator.hold(true);
  }

  function rest() {
    if (!trials.isTrying) spectator.hold(false);
  }

  return {
    describe,
    hasChanges: () => trials.elements(view.page).length > 0,
    /** What is on show, in short. */
    changes() {
      settle();
      return briefChanges(trials.list(view.page));
    },
    firstChanged,
    onLiveSite,
    requireBase,
    inspect(element: Element) {
      requireBase();
      return inspectElement(element, refs);
    },
    try(edits: readonly TrialEdit[], find: (ref: string) => Element) {
      settle();
      // Wherever the User looks around, they are to see it happen.
      spectator.comeBack();
      const done = trials.try(edits, view.page, find);
      const [first = null] = [
        ...done.filter(({ kind }) => kind !== "hide"),
        ...done,
      ];
      // What the assistant had added itself is gone when it hides that.
      const shown = first?.element.isConnected ? subjectOf(first) : null;
      if (shown) highlight.showInView(shown, labelOf(shown));
      showBox(first?.kind === "hide" ? null : shown);
      revise();
      return {
        subject: first?.element.isConnected ? first.element : null,
        changes: briefChanges(trials.list(view.page)),
        added: done.flatMap(({ element, kind }) =>
          kind === "add" ? [summarize(element, refs)] : [],
        ),
      };
    },
    /**
     * Begins on the pictures of what is on show, which take a moment, so that
     * the draft has them at once.
     */
    drawAhead() {
      if (drafts.current?.status === "open") return;
      suggestions.make(view.page, firstChanged());
    },
    undo(which: "last" | "all") {
      settle();
      spectator.comeBack();
      return undo(which);
    },
    settle,
    /** The Developer is done. Without a change on show the copy rests too. */
    rest,
    /**
     * Nothing is tried any more. What was sent stays on the copy, as the
     * comment it is on the board.
     */
    clear(feedbackId?: string) {
      clearTimeout(pickTimer);
      pickTimer = undefined;
      if (feedbackId) spectator.keep(feedbackId);
      trials.undo("all");
      showBox(null);
      rest();
    },
    destroy() {
      clearTimeout(pickTimer);
      cancelAnimationFrame(frame);
      box.destroy();
    },
  };
}

export type TryOut = ReturnType<typeof createTryOut>;
