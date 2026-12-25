import {
  isSamePage,
  redactPageUrl,
  withoutAccessParam,
} from "@workspace/widget-core";

import { briefChanges } from "./brief-changes.js";
import type { createDrafts } from "./drafts.js";
import { summarize } from "./element-summary.js";
import type { CommentSubject } from "./feedback.js";
import { checkLink, checkUrl } from "./link-guard.js";
import type { LinkCheck } from "./link-guard.js";
import { readOutline } from "./outline.js";
import type { PageHandlers } from "./page-rpc.js";
import { PageError } from "./rpc-reply.js";
import { bringToCentre, findScroller, isAtBottom } from "./scrolling.js";
import type { Spectator } from "./spectator.js";
import type { TryOut } from "./try-out.js";
import type { PageInfo } from "./view.js";

type HandlersInput = {
  spectator: Spectator;
  drafts: ReturnType<typeof createDrafts<CommentSubject>>;
  tryOut: TryOut;
};

const SCROLL_SHARE = 0.8;
const IMAGES_WAIT_MS = 1500;

function wait(ms: number) {
  return new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));
}

/** Gives what just came on screen a moment: lazy images, reveal animations. */
async function settleScreen(page: Document) {
  await wait(120);
  const view = page.defaultView;
  const loading = [...page.images].filter((image) => {
    const { top, bottom } = image.getBoundingClientRect();
    return !image.complete && bottom > 0 && top < (view?.innerHeight ?? 0);
  });
  await Promise.race([
    Promise.all(loading.map((image) => image.decode().catch(() => null))),
    wait(loading.length ? IMAGES_WAIT_MS : 0),
  ]);
}

// Claude reads the address and the conversation keeps it. The view itself
// stays on the page as it is.
function shown(info: PageInfo) {
  return { ...info, url: redactPageUrl(info.url) };
}

function requireAllowed(check: LinkCheck) {
  if (!check.allowed) throw new PageError("refused", check.message);
  return check.url;
}

export function createPageHandlers({
  spectator,
  drafts,
  tryOut,
}: HandlersInput): PageHandlers {
  const { view, refs, highlight } = spectator;

  function find(ref: string) {
    const element = refs.resolve(ref);
    if (!element) {
      throw new PageError(
        "stale_ref",
        `${ref} is not on this page any more. Read the page again.`,
      );
    }
    return element;
  }

  async function bringIntoView(element: Element) {
    bringToCentre(element, view.roomFor(element));
    await settleScreen(element.ownerDocument);
    await view.pointAt(element);
  }

  async function open(url: URL, timeoutMs: number, link?: Element) {
    if (tryOut.hasChanges()) {
      throw new PageError("unsent_changes", "Unsent changes are on show.");
    }
    return shown(await spectator.open(url, timeoutMs, link));
  }

  return {
    async context() {
      await view.ready;
      const { url, title } = view.info;
      const { userPage } = spectator;
      const userUrl = withoutAccessParam(userPage.URL);
      return {
        mode: view.mode,
        userUrl: redactPageUrl(userUrl),
        userTitle: userPage.title,
        aiUrl: redactPageUrl(url),
        aiTitle: title,
        samePage: isSamePage(url, userUrl),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        changes: tryOut.changes(),
        comments: [...spectator.titles],
      };
    },

    async read({ query, ref }) {
      await view.ready;
      const within = ref ? find(ref) : undefined;
      if (within) await view.pointAt(within);
      const read = readOutline(view.page, refs, { query, within });
      return { ...shown(view.info), ...read };
    },

    async scroll({ ref, direction }) {
      await view.ready;
      const scroller = findScroller(view.page);
      if (ref) {
        await bringIntoView(find(ref));
      } else {
        const step = scroller.clientHeight * SCROLL_SHARE;
        const top = {
          up: scroller.scrollTop - step,
          down: scroller.scrollTop + step,
          top: 0,
          bottom: scroller.scrollHeight,
        }[direction ?? "down"];
        // A site's own smooth scrolling would answer before it arrives.
        scroller.scrollTo({ top, behavior: "instant" });
        await settleScreen(view.page);
      }
      return {
        scrollY: Math.round(scroller.scrollTop),
        atBottom: isAtBottom(scroller),
      };
    },

    async openLink({ ref }, timeoutMs) {
      await view.ready;
      const element = find(ref);
      const link =
        element.closest("a") ?? element.querySelector("a") ?? element;
      const url = requireAllowed(checkLink(link, view.info.url));
      await bringIntoView(link);
      return open(url, timeoutMs, link);
    },

    async goTo({ path }, timeoutMs) {
      await view.ready;
      return open(requireAllowed(checkUrl(path, view.info.url)), timeoutMs);
    },

    async goToUser(_params, timeoutMs) {
      await view.ready;
      const { userPage } = spectator;
      const userUrl = withoutAccessParam(userPage.URL);
      if (view.mode === "shared_page" || userPage === view.page) {
        return shown(view.info);
      }
      // Read first: opening the page takes the one they look at away.
      const { scrollTop } = findScroller(userPage);
      const info = isSamePage(userUrl, view.info.url)
        ? shown(view.info)
        : await open(requireAllowed(checkUrl(userUrl, userUrl)), timeoutMs);
      // What the User calls "this" is most likely what they have on screen.
      findScroller(view.page).scrollTo({
        top: scrollTop,
        behavior: "instant",
      });
      return info;
    },

    async highlight({ ref }) {
      await view.ready;
      const element = find(ref);
      highlight.clear();
      await bringIntoView(element);
      const summary = summarize(element, refs);
      highlight.show(element, summary.label);
      return summary;
    },

    clearHighlight() {
      highlight.clear();
      return {};
    },

    async draftComment(
      { ref, title, comment, requestType, ...said },
      timeoutMs,
    ) {
      await view.ready;
      tryOut.settle();
      const element = ref
        ? tryOut.onLiveSite(find(ref))
        : tryOut.firstChanged();
      const hasChanges = tryOut.hasChanges();
      if (!hasChanges) {
        highlight.clear();
        if (element) await bringIntoView(element);
      }
      const subject = tryOut.describe(element, said);
      if (!hasChanges && element && subject.element) {
        highlight.show(element, subject.element.label);
      }
      const draft = drafts.open(subject, { title, comment, requestType });
      // A slow picture still reaches the screen and the saved comment.
      const ready = await Promise.race([subject.screenshot, wait(timeoutMs)]);
      return {
        draftId: draft.id,
        element: subject.element,
        hasScreenshot: ready !== null,
        changes: briefChanges(subject.suggestion?.changes ?? []),
        isSpectating: view.isSpectating,
      };
    },

    async inspect({ ref }) {
      await view.ready;
      const element = find(ref);
      tryOut.requireBase();
      // A part revealed on scroll is blank until it is in view, and so would
      // be the picture before the change, which starts here.
      await bringIntoView(element);
      return tryOut.inspect(element);
    },

    async tryChanges({ edits }) {
      await view.ready;
      const [first] = edits;
      const target = first && ("target" in first ? first.target : first.ref);
      const element = target ? find(target) : null;
      tryOut.requireBase();
      // It is seen to go there before it changes anything, and a part
      // revealed on scroll is shown in the picture before the change.
      if (element) await bringIntoView(element);
      await tryOut.prepare();
      const { subject, changes, added } = tryOut.try(edits, find);
      if (subject && subject !== element) await bringIntoView(subject);
      return { changes, added };
    },

    async undoChanges({ which }) {
      await view.ready;
      return { changes: tryOut.undo(which) };
    },

    async saveComment({ draftId }) {
      tryOut.settle();
      return { feedbackId: await drafts.save(draftId) };
    },

    discardComment({ draftId }) {
      drafts.discard(draftId);
      return {};
    },
  };
}
