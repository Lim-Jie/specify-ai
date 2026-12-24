import { createCompiled } from "./compiled.js";
import type { FeedbackItem } from "@workspace/widget-core";
import { createElementRefs } from "./element-refs.js";
import { createTrials } from "./trials.js";
import type { ViewBarActions } from "./view-bar.js";
import { createView } from "./view.js";

type BrowseInput = ViewBarActions & {
  container: ShadowRoot;
  url: string;
  items: () => readonly FeedbackItem[];
  onLink: (link: Element) => void;
};

/**
 * One more copy of the site, for a User who looks at another page while the
 * assistant's own copy is needed where it is: a change on it that was not sent
 * yet would be lost with its page. It shows the changes of the comments too.
 */
export function createBrowse({ container, url, items, ...bar }: BrowseInput) {
  const trials = createTrials();
  const view = createView({
    container,
    url,
    refs: createElementRefs(),
    onPage: () => undefined,
    ...bar,
  });
  const compiled = createCompiled({ view, trials, items });
  compiled.setShown(true);
  view.setSpectating(true);

  return {
    view,
    compiled,
    async open(target: URL, timeoutMs: number, link?: Element) {
      compiled.leave();
      try {
        await view.open(target, timeoutMs, link);
      } finally {
        compiled.stay();
      }
    },
    destroy() {
      compiled.destroy();
      view.destroy();
    },
  };
}

export type Browse = ReturnType<typeof createBrowse>;
