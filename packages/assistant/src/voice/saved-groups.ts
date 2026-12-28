import { resolveElement } from "@workspace/widget-core";
import {
  MOVED_FROM_ATTRIBUTE,
  TRIAL_STYLE_PROPERTIES,
} from "@workspace/voice-protocol";
import type { SuggestedChange, TrialEdit } from "@workspace/voice-protocol";

import { addedWith, readMovedFrom } from "./new-elements.js";
import { applyEdit, backwards, standing, standInStep } from "./trial-edits.js";
import type { Step } from "./trial-edits.js";

/** The changes of one comment that is on the board. */
export type SavedComment = { id: string; changes: readonly SuggestedChange[] };

type Group = { id: string; steps: Step[]; missing: SuggestedChange[] };
type IsReady = (element: Element) => boolean;
type Side = NonNullable<SuggestedChange["place"]>["side"];
/** Null stands for one that is not on the page, or not yet. */
type Found = {
  element: Element | null;
  anchor: Element | null;
  /** What goes into something new, by its selector. */
  movedIn: Map<string, Element>;
} | null;

const STYLES: readonly string[] = TRIAL_STYLE_PROPERTIES;

/** Whether two steps change one thing, such as the colour of one element. */
function isSameThing(a: Step, b: Step) {
  return (
    a.element === b.element && a.kind === b.kind && a.property === b.property
  );
}

/** Whether enough was kept to do it again. Older comments lack the place. */
function canRepeat({ kind, property, place }: SuggestedChange) {
  if (kind === "style") return STYLES.includes(property ?? "");
  return kind === "add" || kind === "move" ? place !== undefined : true;
}

/** The change as an edit of the element "what", put by the element "where". */
function editOf(change: SuggestedChange, side: Side): TrialEdit {
  const { kind, property, after, written } = change;
  switch (kind) {
    case "style":
      return {
        kind,
        ref: "what",
        styles: { [`${property}`]: written ?? after },
      };
    case "text":
      return { kind, ref: "what", text: after };
    case "hide":
      return { kind, ref: "what" };
    case "move":
      return { kind, ref: "what", place: side, target: "where" };
    case "add":
      return { kind, html: after, place: side, target: "where" };
  }
}

/**
 * What the comments on the board suggest, done to the assistant's copy one
 * comment after the other. Nothing here knows when that is wanted.
 */
export function createSavedGroups() {
  let groups: Group[] = [];
  let isTorn = false;

  const steps = () => groups.flatMap((group) => group.steps);

  function takeBack() {
    for (const step of backwards(steps())) {
      isTorn ||= step.isAdrift?.() ?? false;
      try {
        step.revert();
      } catch {
        // The site has rebuilt what is around it
        isTorn = true;
      }
    }
  }

  function redo() {
    steps().forEach((step) => step.apply());
  }

  /** The comment that put this element, or what it is in, on the page. */
  function ownerOf(element: Element) {
    const added = addedWith(element, steps());
    const owner = added && groups.find((one) => one.steps.includes(added));
    return owner?.id ?? null;
  }

  /** Whether all a comment did is in something that a newer one hides. */
  function isCovered(group: Group) {
    const newer = groups.slice(groups.indexOf(group) + 1);
    const hidden = newer.flatMap((one) =>
      standing(one.steps).flatMap(({ kind, element }) =>
        kind === "hide" ? [element] : [],
      ),
    );
    const own = standing(group.steps);
    return (
      own.length > 0 &&
      own.every(({ element }) => hidden.some((box) => box.contains(element)))
    );
  }

  function findIn(
    page: Document,
    change: SuggestedChange,
    isReady: IsReady,
  ): Found {
    const find = (selector: string) => {
      const element = resolveElement(selector, undefined, page);
      return element && isReady(element) ? element : null;
    };
    const element = change.kind === "add" ? null : find(change.selector);
    const anchor = change.place ? find(change.place.selector) : null;
    const selectors = change.kind === "add" ? readMovedFrom(change.after) : [];
    const movedIn = new Map(
      selectors.flatMap((selector) => {
        const one = find(selector);
        return one ? [[selector, one] as const] : [];
      }),
    );
    const isWhole =
      (change.kind === "add" || element) &&
      (!change.place || anchor) &&
      selectors.every((selector) => movedIn.has(selector));
    return isWhole ? { element, anchor, movedIn } : null;
  }

  return {
    steps,
    /** Whether these comments, in this order, are what was done last. */
    isOf(comments: readonly SavedComment[]) {
      return (
        comments.length === groups.length &&
        comments.every(({ id }, index) => groups[index]?.id === id)
      );
    },
    /** Whether something is there by now that a change had to do without. */
    canFindMore(page: Document, isReady: IsReady) {
      return groups.some(({ missing }) =>
        missing.some((change) => findIn(page, change, isReady)),
      );
    },
    /** The comments of which something can be seen. */
    get seen() {
      return groups.flatMap((group) =>
        group.steps.length > 0 && !isCovered(group) ? [group.id] : [],
      );
    },
    /** How many are done, but out of sight because of a newer one. */
    get covered() {
      return groups.filter(isCovered).length;
    },
    /** Whether the site has drawn something anew that was changed. */
    get isBroken() {
      return standing(steps()).some(({ element }) => !element.isConnected);
    },
    /** Whether the page may not be as the site had it once all is undone. */
    get isTorn() {
      return isTorn;
    },
    ownerOf,
    /**
     * The comments on show that are not among these. One that something else
     * was built on, among the rest or `above` them, is left out of the answer.
     */
    outdated(comments: readonly SavedComment[], above: readonly Step[]) {
      const isListed = ({ id }: Group) => comments.some((one) => one.id === id);
      if (groups.every(isListed)) return [];
      const builtOn = new Set<string | null>();
      const hold = ({ element, target = element }: Step) => {
        builtOn.add(ownerOf(element)).add(ownerOf(target));
      };
      above.forEach(hold);
      return backwards(groups).flatMap((group) => {
        if (!isListed(group) && !builtOn.has(group.id)) return [group.id];
        group.steps.forEach(hold);
        return [];
      });
    },
    /** Takes these comments out from beneath what was done `above` them. */
    drop(ids: readonly string[], above: readonly Step[]) {
      takeBack();
      const all = [...steps(), ...above];
      const gone = groups
        .filter(({ id }) => ids.includes(id))
        .flatMap((group) => group.steps);
      for (const step of backwards(gone)) {
        const next = all
          .slice(all.indexOf(step) + 1)
          .find((one) => !gone.includes(one) && isSameThing(one, step));
        // It was measured with this one in place.
        if (next) next.before = step.before;
      }
      groups = groups.filter(({ id }) => !ids.includes(id));
      redo();
    },
    /** Takes over what was just tried and is on the board now. */
    keep(id: string, done: Step[]) {
      groups.push({ id, steps: done, missing: [] });
    },
    /** Does the changes of `comments`, and no others. */
    show(
      page: Document,
      comments: readonly SavedComment[],
      isReady: IsReady = () => true,
    ) {
      takeBack();
      groups = [];
      // Looked up before anything is changed, as they were written down.
      const found = comments.map(({ changes }) =>
        changes.map((change) =>
          change.basedOn ? null : findIn(page, change, isReady),
        ),
      );
      const last = new Map<Element, Partial<Record<Side, Element>>>();

      /** Behind what an earlier change has put in the same place. */
      function placeFor(anchor: Element, side: Side) {
        const behind = last.get(anchor)?.[side];
        const box = side === "after" ? anchor.parentElement : anchor;
        return behind && behind.parentElement === box
          ? { target: behind, side: "after" as const }
          : { target: anchor, side };
      }

      function repeat(
        change: SuggestedChange,
        { element, anchor, movedIn }: Exclude<Found, null>,
      ) {
        const side = change.place?.side ?? "after";
        const place = anchor && placeFor(anchor, side);
        const done = applyEdit(editOf(change, place?.side ?? side), (ref) => {
          const one = ref === "what" ? element : place?.target;
          if (!one) throw new Error("The element is gone.");
          return one;
        });
        const put = done.at(-1)?.element;
        if (anchor && put) {
          last.set(anchor, { ...last.get(anchor), [side]: put });
        }
        const stands = done.flatMap((step) => [
          ...step.element.querySelectorAll(`[${MOVED_FROM_ATTRIBUTE}]`),
        ]);
        for (const stand of stands) {
          const one = movedIn.get(
            stand.getAttribute(MOVED_FROM_ATTRIBUTE) ?? "",
          );
          if (!one) continue;
          const step = standInStep(stand, one);
          step.apply();
          done.push(step);
        }
        return done;
      }

      comments.forEach(({ id, changes }, index) => {
        const group: Group = { id, steps: [], missing: [] };
        changes.forEach((change, at) => {
          if (!canRepeat(change)) return;
          // An element of an earlier suggestion is there only with that one.
          const isOrphan =
            change.basedOn && !groups.some((one) => one.id === change.basedOn);
          if (isOrphan) return;
          const where = change.basedOn
            ? findIn(page, change, () => true)
            : found[index]?.[at];
          if (!where) {
            group.missing.push(change);
            return;
          }
          try {
            group.steps.push(...repeat(change, where));
          } catch {
            // The site has changed since, and this no longer fits
          }
        });
        groups.push(group);
      });
    },
    revert: takeBack,
    apply: redo,
    /** Another page is in, and all of it went with the last one. */
    forget() {
      groups = [];
      isTorn = false;
    },
  };
}
