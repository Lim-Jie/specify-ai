import type { SuggestedChange, TrialEdit } from "@workspace/voice-protocol";
import {
  MAX_SUGGESTED_CHANGES,
  MAX_SUGGESTED_HTML_LENGTH,
} from "@workspace/voice-protocol";
import { cutText } from "@workspace/widget-core";

import { labelOf } from "./element-summary.js";
import { coreOf } from "./element-text.js";
import { addedWith, movedInto, writeHtml } from "./new-elements.js";
import { PageError } from "./rpc-reply.js";
import { createSavedGroups } from "./saved-groups.js";
import type { SavedComment } from "./saved-groups.js";
import { holdScroll } from "./scrolling.js";
import { generateSelectors } from "./selectors.js";
import {
  applyEdit,
  backwards,
  describePlace,
  standing,
  styleStep,
} from "./trial-edits.js";
import type { Step } from "./trial-edits.js";

type Batch = { steps: Step[]; isPicked: boolean };
type Name = { selector: string; label: string };
type Net = Pick<
  Step,
  "element" | "kind" | "property" | "before" | "after" | "written" | "display"
>;

const MAX_SELECTOR_LENGTH = 1000;
const MAX_LABEL_LENGTH = 200;
const MAX_WRITTEN_LENGTH = 200;

const isPut = ({ kind }: Pick<Step, "kind">) =>
  kind === "add" || kind === "move";

/**
 * What was put somewhere in the order it stands in, so that doing it again
 * one by one ends the same. All else keeps its place in the list.
 */
function inPageOrder(nets: Net[]) {
  const put = nets.filter(isPut).sort((a, b) => {
    const order = a.element.compareDocumentPosition(b.element);
    return order & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
  return nets.map((net) => (isPut(net) ? (put.shift() ?? net) : net));
}

const isSameThing = (one: Net, { element, kind, property }: Step) =>
  one.element === element && one.kind === kind && one.property === property;

/** Whether it was done to, or in, something that is hidden by now. */
function isOutOfSight(net: Net, nets: readonly Net[], steps: readonly Step[]) {
  // What was moved in there can be seen to be gone from its old place.
  const hasMoved =
    net.kind === "move" ||
    (net.kind === "add" && movedInto(net.element, steps).length > 0);
  if (hasMoved) return false;
  return nets.some(
    (other) =>
      other !== net &&
      other.kind === "hide" &&
      other.element.contains(net.element),
  );
}

/** One entry per thing that is different now, however often it was changed. */
function netChanges(batches: readonly Batch[]) {
  const nets: Net[] = [];
  const steps = standing(batches.flatMap((batch) => batch.steps));
  for (const step of steps) {
    const { element, kind, property, after, written } = step;
    let { before } = step;
    const within = kind === "add" ? null : addedWith(element, steps);
    const putInto = isPut(step)
      ? addedWith(element.parentElement, steps)
      : null;
    // Of what is new already, whose HTML shows it.
    if (within ?? putInto) continue;
    if (kind === "style" && property === "display") {
      // Shown again, it counts as if it had never been hidden.
      const hidden = nets.findIndex(
        (net) => net.element === element && net.kind === "hide",
      );
      const [gone] = hidden < 0 ? [] : nets.splice(hidden, 1);
      if (gone) before = gone.display ?? null;
    }
    const known = nets.find((net) => isSameThing(net, step));
    if (known) Object.assign(known, { after, written });
    else nets.push({ ...step, before });
  }
  return inPageOrder(
    nets.filter(
      (net) => net.before !== net.after && !isOutOfSight(net, nets, steps),
    ),
  );
}

/**
 * Everything done to one page of the assistant's copy: what the comments on
 * the board suggest, and on top of it what the Developer tries now. It is gone
 * when the copy loads another page, and never touches the User's own.
 */
export function createTrials() {
  const saved = createSavedGroups();
  let batches: Batch[] = [];
  let page: Document | null = null;
  let revision = 0;
  let isOff = false;
  // Taken from the live site, whatever was changed on the copy.
  let names = new Map<Element, Name>();

  function forgetOtherPage(current: Document) {
    if (page === current) return;
    page = current;
    batches = [];
    saved.forget();
    names = new Map();
    revision += 1;
  }

  function learnNames(elements: Element[]) {
    const unknown = elements.filter((element) => !names.has(element));
    if (unknown.length === 0) return;
    onLive(() => {
      for (const element of unknown) {
        names.set(element, {
          selector: generateSelectors(element).best,
          label: labelOf(element),
        });
      }
    });
  }

  function nameOf({ element, kind }: Pick<Net, "element" | "kind">): Name {
    const known = names.get(element);
    if (known && kind !== "add") return known;
    // Not on the live site, so it goes by the element it was put next to.
    const beside = liveBeside(element);
    return {
      selector: (beside && names.get(beside)?.selector) ?? "",
      label: `${labelOf(coreOf(element))}. ${describePlace(element)}`,
    };
  }

  function steps() {
    return batches.flatMap((batch) => batch.steps);
  }

  const allSteps = () => [...standing(saved.steps()), ...standing(steps())];

  function isAdded(element: Element) {
    return addedWith(element, allSteps()) !== null;
  }

  /** What a new element stands next to, or in, on the live site as well. */
  function liveBeside(element: Element): Element | null {
    const beside = element.previousElementSibling ?? element.parentElement;
    return beside && isAdded(beside) ? liveBeside(beside) : beside;
  }

  /** What an element was put next to, or in, that stands there by itself. */
  function anchorOf(element: Element) {
    const put = new Set(
      allSteps().flatMap((step) => (isPut(step) ? [step.element] : [])),
    );
    let sibling = element.previousElementSibling;
    while (sibling && put.has(sibling)) {
      sibling = sibling.previousElementSibling;
    }
    if (sibling) return { element: sibling, side: "after" as const };
    const parent = element.parentElement;
    return parent && { element: parent, side: "first_in" as const };
  }

  function revert(batch: Batch) {
    backwards(batch.steps).forEach((step) => step.revert());
  }

  /** Takes off what is tried now, and answers how to put it back. */
  function takeOff() {
    if (isOff) return () => undefined;
    const done = steps();
    const scrollBack = holdScroll(done.map(({ element }) => element));
    backwards(done).forEach((step) => step.revert());
    isOff = true;
    return () => {
      isOff = false;
      done.forEach((step) => step.apply());
      scrollBack();
    };
  }

  function onBase<T>(look: () => T) {
    const putBack = takeOff();
    try {
      return look();
    } finally {
      putBack();
    }
  }

  function onLive<T>(look: () => T) {
    return onBase(() => {
      saved.revert();
      try {
        return look();
      } finally {
        saved.apply();
      }
    });
  }

  /**
   * Where it is found again, on the live site or on an earlier suggestion, and
   * the HTML of what is new.
   */
  function whereIs({ element, kind }: Net) {
    const anchor = kind === "add" || kind === "move" ? anchorOf(element) : null;
    const movedIn = kind === "add" ? movedInto(element, standing(steps())) : [];
    const about = [
      ...(kind === "add" ? movedIn : [element]),
      ...(anchor ? [anchor.element] : []),
    ];
    const [basedOn] = about.flatMap((one) => saved.ownerOf(one) ?? []);
    if (!basedOn) learnNames(about);
    const selectorOf = (one: Element) =>
      basedOn
        ? onBase(() => generateSelectors(one).best)
        : (names.get(one)?.selector ?? "");
    return {
      ...(basedOn && {
        basedOn,
        ...(kind !== "add" && { selector: selectorOf(element) }),
      }),
      ...(anchor && {
        place: { selector: selectorOf(anchor.element), side: anchor.side },
      }),
      ...(kind === "add" && {
        after: cutText(
          writeHtml(
            element,
            new Map(movedIn.map((one) => [one, selectorOf(one)])),
          ),
          MAX_SUGGESTED_HTML_LENGTH,
        ),
      }),
    };
  }

  return {
    /** Does all of `edits`, or none of them. */
    try(
      edits: readonly TrialEdit[],
      current: Document,
      find: (ref: string) => Element,
    ) {
      forgetOtherPage(current);
      const batch: Batch = { steps: [], isPicked: false };
      // Looked up before anything changes: an edit may take out what the next
      // one is put beside.
      const refs = edits.flatMap((edit) => [
        ...("ref" in edit ? [edit.ref] : []),
        ...("target" in edit ? [edit.target] : []),
      ]);
      const found = new Map(refs.map((ref) => [ref, find(ref)]));
      learnNames([...found.values()]);
      const done = steps();
      try {
        for (const edit of edits) {
          const made = applyEdit(edit, (ref) => found.get(ref) ?? find(ref), [
            ...done,
            ...batch.steps,
          ]);
          batch.steps.push(...made);
        }
        if (netChanges([...batches, batch]).length > MAX_SUGGESTED_CHANGES) {
          throw new PageError("refused", "Too many changes are on show.");
        }
      } catch (error) {
        revert(batch);
        throw error;
      }
      batches.push(batch);
      revision += 1;
      learnNames(
        batch.steps.flatMap(({ kind, element }) => {
          const beside = kind === "add" ? liveBeside(element) : null;
          return beside ? [beside] : [];
        }),
      );
      return batch.steps.map(({ element, kind }) => ({ element, kind }));
    },
    /** The User picked a colour. Dragging through many is one change. */
    pick(element: Element, property: string, value: string) {
      const last = batches.at(-1);
      const [only] = last?.steps ?? [];
      if (
        last?.isPicked &&
        only?.element === element &&
        only.property === property
      ) {
        revert(last);
        batches.pop();
      }
      learnNames([element]);
      batches.push({
        steps: [styleStep(element, property, value)],
        isPicked: true,
      });
    },
    undo(which: "last" | "all") {
      const undone = which === "all" ? batches : batches.slice(-1);
      backwards(undone).forEach(revert);
      batches = batches.slice(0, batches.length - undone.length);
      revision += 1;
    },
    takeOff,
    /** Runs `look` without what is tried now. Nobody sees it: no frame is drawn. */
    onBase,
    /** Runs `look` on the page as it is for everyone. */
    onLive,
    /** The changes on show, as the board lists them. */
    list(current: Document): SuggestedChange[] {
      forgetOtherPage(current);
      return netChanges(batches).map((net) => {
        const { written, kind, property, before, after } = net;
        const { selector, label } = nameOf(net);
        const listed = {
          kind,
          property,
          before,
          after,
          selector,
          ...whereIs(net),
          label: cutText(label, MAX_LABEL_LENGTH),
          ...(written && written.length <= MAX_WRITTEN_LENGTH && { written }),
        };
        return {
          ...listed,
          selector: cutText(listed.selector, MAX_SELECTOR_LENGTH),
        };
      });
    },
    elements(current: Document) {
      forgetOtherPage(current);
      const done = standing(steps());
      return netChanges(batches).flatMap(({ element, kind }) => {
        // What was moved into something new is seen as a part of that.
        const isInNew =
          kind !== "add" &&
          done.some(
            (one) => one.kind === "add" && one.element.contains(element),
          );
        return isInNew ? [] : [{ element, kind }];
      });
    },
    /** Whether this element is only on the copy. */
    isAdded,
    /** Whether something is tried, be it without a difference in the end. */
    get isTrying() {
      return batches.length > 0;
    },
    /** What is tried now is on the board, as this comment. */
    keep(id: string) {
      if (batches.length > 0) saved.keep(id, steps());
      batches = [];
    },
    /** What the comments on the board suggest, beneath what is tried now. */
    saved: {
      isOf: saved.isOf,
      canFindMore: saved.canFindMore,
      get seen() {
        return saved.seen;
      },
      get covered() {
        return saved.covered;
      },
      get isBroken() {
        return saved.isBroken;
      },
      get isTorn() {
        return saved.isTorn;
      },
      /** The elements they changed that can be seen. */
      elements: () =>
        standing(saved.steps()).flatMap(({ element, kind }) =>
          kind === "hide" ? [] : [element],
        ),
      /**
       * Answers whether the page has changed. While something is tried on top
       * of them, comments only leave: another one could change what is tried.
       */
      show(
        current: Document,
        comments: readonly SavedComment[],
        isReady?: (element: Element) => boolean,
      ) {
        forgetOtherPage(current);
        if (batches.length > 0) {
          const outdated = saved.outdated(comments, steps());
          if (outdated.length === 0) return false;
          onBase(() => saved.drop(outdated, steps()));
          return true;
        }
        saved.show(current, comments, isReady);
        return true;
      },
    },
    /** Another one once something else is tried, or taken back. */
    get revision() {
      return revision;
    },
  };
}

export type Trials = ReturnType<typeof createTrials>;
