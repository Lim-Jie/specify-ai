import { resolveElement } from "@workspace/widget-core";
import type { FeedbackItem } from "@workspace/widget-core";

import { createCompiled, isAlive } from "./compiled.js";
import { createElementRefs } from "./element-refs.js";
import { createFlags } from "./flags.js";
import type { OpenComment } from "./flags.js";
import type { PressedPart } from "./page-spot.js";
import { findScroller } from "./scrolling.js";
import { createTrials } from "./trials.js";
import type { ViewBarActions } from "./view-bar.js";
import { createView } from "./view.js";

/** What a page needs at most to bring in the part that was pressed. */
const PATIENCE_MS = 5000;
const LOOK_EVERY_MS = 100;

type BrowseInput = ViewBarActions & {
  container: ShadowRoot;
  url: string;
  items: () => readonly FeedbackItem[];
  openComment: OpenComment;
  onKey: (event: KeyboardEvent) => void;
};

/**
 * One more copy of the site, for a User who looks around while the assistant's
 * own copy is needed as it is: a change on it that was not sent yet would be
 * lost with its page. It shows the changes and flags of the comments too.
 */
export function createBrowse({
  container,
  url,
  items,
  openComment,
  ...bar
}: BrowseInput) {
  const trials = createTrials();
  let isUsed = false;
  const view = createView({
    container,
    url,
    refs: createElementRefs(),
    onPage() {
      isUsed = false;
    },
    onPress(element) {
      isUsed = true;
      compiled.makeWay(element);
      return true;
    },
    ...bar,
  });
  const compiled = createCompiled({ view, trials, items });
  const flags = createFlags({
    container,
    view,
    flagged: () => compiled.flagged,
    openComment,
  });
  let isGone = false;
  compiled.setShown(true);
  view.setSpectating(true);

  /** The same part on this copy, once the site's own code answers to it. */
  function find({ spot: { selectors }, text }: PressedPart) {
    const page = view.loaded;
    if (!page) return null;
    const part = trials.onLive(() => {
      const found = resolveElement(selectors.best, selectors.strategies, page);
      // The page may have come back with others in its place.
      return found?.textContent === text ? found : null;
    });
    return part && isAlive(part) ? part : null;
  }

  return {
    view,
    compiled,
    flags,
    /** Whether the User did something on this page that it would forget. */
    get isUsed() {
      return isUsed;
    },
    async press(pressed: PressedPart) {
      await view.ready;
      if (view.loaded) {
        findScroller(view.loaded).scrollTo({
          top: pressed.top,
          behavior: "instant",
        });
      }
      const until = performance.now() + PATIENCE_MS;
      let part = find(pressed);
      while (!isGone && !part && performance.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
        part = find(pressed);
      }
      if (isGone) return;
      if (part) view.pressAgain(part);
      else view.bar.notify("The page opened again. Press once more.");
    },
    destroy() {
      isGone = true;
      flags.destroy();
      compiled.destroy();
      view.destroy();
    },
  };
}

export type Browse = ReturnType<typeof createBrowse>;
