import type { SuggestedChange, TrialEdit } from "@workspace/voice-protocol";
import {
  MAX_ADDED_HTML_LENGTH,
  MAX_SUGGESTED_CHANGES,
} from "@workspace/voice-protocol";

import { labelOf } from "./element-summary.js";
import { coreOf } from "./element-text.js";
import { PageError } from "./rpc-reply.js";
import { generateSelectors } from "./selectors.js";
import {
  applyEdit,
  backwards,
  describePlace,
  styleStep,
} from "./trial-edits.js";
import type { Step } from "./trial-edits.js";

type Batch = { steps: Step[]; isPicked: boolean };
type Name = { selector: string; label: string };
type Net = Pick<Step, "element" | "kind" | "property" | "before" | "after">;

const MAX_SELECTOR_LENGTH = 1000;
const MAX_LABEL_LENGTH = 200;

function htmlOf(element: Element) {
  return element.outerHTML
    .replaceAll(' style=""', "")
    .slice(0, MAX_ADDED_HTML_LENGTH);
}

/** One entry per thing that is different now, however often it was changed. */
function netChanges(batches: readonly Batch[]) {
  const nets: Net[] = [];
  const steps = batches.flatMap((batch) => batch.steps);
  const added = steps.flatMap(({ kind, element }) =>
    kind === "add" ? [element] : [],
  );
  for (const { element, kind, property, before, after } of steps) {
    const isPart = added.some(
      (root) => root.contains(element) && (kind !== "add" || root !== element),
    );
    // Of what is new already, whose HTML shows it.
    if (isPart) continue;
    if (kind === "add") {
      nets.push({ element, kind, property, before, after: htmlOf(element) });
      continue;
    }
    const known = nets.find(
      (net) =>
        net.element === element &&
        net.kind === kind &&
        net.property === property,
    );
    if (known) known.after = after;
    else nets.push({ element, kind, property, before, after });
  }
  return nets.filter(({ before, after }) => before !== after);
}

/**
 * What the Developer tries on one page of the assistant's copy. It is gone
 * when the copy loads another page, and never touches the User's own.
 */
export function createTrials() {
  let batches: Batch[] = [];
  let page: Document | null = null;
  // Taken before the first change, so they hold on the live site too.
  let names = new Map<Element, Name>();

  function forgetOtherPage(current: Document) {
    if (page === current) return;
    page = current;
    batches = [];
    names = new Map();
  }

  function learnNames(elements: Element[]) {
    const unknown = elements.filter((element) => !names.has(element));
    if (unknown.length === 0) return;
    onOriginal(() => {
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

  function isAdded(element: Element) {
    return steps().some(
      (step) => step.kind === "add" && step.element.contains(element),
    );
  }

  /** What a new element stands next to, or in, on the live site as well. */
  function liveBeside(element: Element): Element | null {
    const beside = element.previousElementSibling ?? element.parentElement;
    return beside && isAdded(beside) ? liveBeside(beside) : beside;
  }

  function revert(batch: Batch) {
    backwards(batch.steps).forEach((step) => step.revert());
  }

  function onOriginal<T>(look: () => T) {
    const done = steps();
    backwards(done).forEach((step) => step.revert());
    try {
      return look();
    } finally {
      done.forEach((step) => step.apply());
    }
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
      learnNames(
        edits.flatMap((edit) => [
          ...("ref" in edit ? [find(edit.ref)] : []),
          ...("target" in edit ? [find(edit.target)] : []),
        ]),
      );
      try {
        for (const edit of edits) batch.steps.push(...applyEdit(edit, find));
        if (netChanges([...batches, batch]).length > MAX_SUGGESTED_CHANGES) {
          throw new PageError("refused", "Too many changes are on show.");
        }
      } catch (error) {
        revert(batch);
        throw error;
      }
      batches.push(batch);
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
    },
    /** Runs `look` on the page as it was. Nobody sees it: no frame is drawn. */
    onOriginal,
    /** The changes on show, as the board lists them. */
    list(current: Document): SuggestedChange[] {
      forgetOtherPage(current);
      return netChanges(batches).map(({ element, ...change }) => {
        const { selector, label } = nameOf({ element, kind: change.kind });
        return {
          ...change,
          selector: selector.slice(0, MAX_SELECTOR_LENGTH),
          label: label.slice(0, MAX_LABEL_LENGTH),
        };
      });
    },
    elements(current: Document) {
      forgetOtherPage(current);
      return netChanges(batches).map(({ element, kind }) => ({
        element,
        kind,
      }));
    },
  };
}

export type Trials = ReturnType<typeof createTrials>;
