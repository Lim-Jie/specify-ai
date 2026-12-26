import { withoutAccessParam } from "@workspace/widget-core";
import { AI_VIEW_WINDOW_NAME } from "@workspace/voice-protocol";
import type { ViewMode } from "@workspace/voice-protocol";

import { createElement } from "../dom.js";
import { CHANGE_CARD, SPECTATOR_BAR } from "../layout.js";
import type { ElementRefs } from "./element-refs.js";
import { pointOn } from "./pointer.js";
import type { Point } from "./pointer.js";
import { PageError } from "./rpc-reply.js";
import { createViewBar } from "./view-bar.js";
import type { ViewBarActions } from "./view-bar.js";
import { createViewScroll } from "./view-scroll.js";

const FIRST_LOAD_TIMEOUT_MS = 20_000;
const POLL_MS = 50;
/** A click a router ignored: the address is opened directly instead. */
const ROUTER_PATIENCE_MS = 2000;
const QUIET_MS = 300;
const SETTLE_LIMIT_MS = 3000;
/** Less than this over the panel is no place to show a change in. */
const LEAST_ROOM = 140;
const CURSOR_GLIDE_MS = 500;
/** Long enough to see what it took hold of. */
const CURSOR_HOLD_MS = 1500;

export type PageInfo = { url: string; title: string };

export type View = {
  /** Settles once the page is in, or the site has refused the frame. */
  ready: Promise<void>;
  readonly mode: ViewMode;
  /** The page the assistant works on. */
  readonly page: Document;
  /** The page in the copy, null while there is none. */
  readonly loaded: Document | null;
  readonly info: PageInfo;
  /** Opens an address, through `link` when the site routes in the browser. */
  open: (url: URL, timeoutMs: number, link?: Element) => Promise<PageInfo>;
  /** Loads the page in the copy anew, as the site has it. */
  reload: () => void;
  /** Holds marks drawn over the page, in its own coordinates. */
  layer: HTMLElement;
  /** Whether the User sees this copy, over the whole window. */
  readonly isSpectating: boolean;
  setSpectating: (spectating: boolean) => void;
  /** The line over the copy. */
  bar: ReturnType<typeof createViewBar>;
  /** How much of the copy, from its top, the panel leaves for this element. */
  roomFor: (element: Element) => number;
  /** Scrolls the copy back to an element, for a User who scrolled away. */
  goTo: (element: Element) => void;
  scrollBy: (distance: number) => void;
  /** Where the assistant's cursor is, and the element it has just gone to. */
  readonly cursor: { at: Point; on: Element | null };
  /** Sends the assistant's cursor there, and waits for it when it is seen. */
  pointAt: (element: Element) => Promise<void>;
  destroy: () => void;
};

type ViewInput = ViewBarActions & {
  container: ShadowRoot;
  url: string;
  refs: ElementRefs;
  onPage: (url: string) => void;
  /** The User pressed a link on the copy. */
  onLink: (link: Element) => void;
};

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Waits until the page stops changing, for a site that renders late. */
async function settle(page: Document) {
  const started = Date.now();
  let lastChange = started;
  const observer = new MutationObserver(() => {
    lastChange = Date.now();
  });
  observer.observe(page, { childList: true, subtree: true });
  while (
    Date.now() - lastChange < QUIET_MS &&
    Date.now() - started < SETTLE_LIMIT_MS
  ) {
    await wait(POLL_MS);
  }
  observer.disconnect();
}

/**
 * Whether following this link is the job of a router in the page. Only then is
 * it clicked: a full load is the safer way everywhere else.
 */
function isClientRouted(link: Element) {
  const view = link.ownerDocument.defaultView;
  if (!view) return false;
  const react = Object.keys(link).find((key) =>
    key.startsWith("__reactProps$"),
  );
  if (react) {
    const props: unknown = Reflect.get(link, react);
    return typeof props === "object" && props !== null && "onClick" in props;
  }
  return (
    ["__NUXT__", "__VUE__", "___gatsby"].some((name) => name in view) ||
    Object.keys(view).some((name) => name.startsWith("__sveltekit")) ||
    link.closest("[ng-version], [data-v-app]") !== null
  );
}

// The second copy must not talk over the first.
function silence(page: Document) {
  const mute = (media: Element) => Reflect.set(media, "muted", true);
  page.querySelectorAll("audio, video").forEach(mute);
  page.addEventListener(
    "play",
    (event) => {
      if (event.target) mute(event.target as Element);
    },
    true,
  );
}

function createFrame(url: string) {
  return createElement("iframe", {
    className: "view-frame",
    attributes: {
      name: AI_VIEW_WINDOW_NAME,
      src: url,
      title: "The assistant's copy of this site",
      // Unreachable for the User and unable to take the focus.
      inert: "",
      "aria-hidden": "true",
      tabindex: "-1",
      // Left out on purpose: forms, popups, dialogs, downloads, and replacing
      // the User's page.
      sandbox: "allow-scripts allow-same-origin",
      allow: "microphone 'none'; camera 'none'; geolocation 'none'",
    },
  });
}

/**
 * The assistant's own copy of the site: a frame of the same origin, laid out at
 * the size of the User's window but unseen. The Spectator view shows the same
 * frame over the page; it is never moved in the document, which would reload it.
 */
export function createView({
  container,
  url,
  refs,
  onPage,
  onLink,
  ...barActions
}: ViewInput): View {
  const frame = createFrame(withoutAccessParam(url));
  const layer = createElement("div", { className: "view-layer" });
  const scroll = createViewScroll({
    page: frameDocument,
    moved: [frame, layer],
    covered: SPECTATOR_BAR,
    roomFor,
    onLink,
  });
  const stage = createElement("div", { className: "view-stage" }, [
    frame,
    scroll.element,
    layer,
  ]);
  const bar = createViewBar(barActions);
  const root = createElement(
    "div",
    {
      className: "view",
      attributes: { role: "region", "aria-label": "AI view" },
    },
    [bar.element, stage],
  );

  let mode: ViewMode = "own_view";
  let isSpectating = false;
  let loads = 0;
  let known: Document | null = null;
  let cursorAt = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let pointed: { element: Element; until: number } | null = null;
  frame.addEventListener("load", () => {
    loads += 1;
    notice();
  });

  /**
   * Null before the first load, while a page has only begun to arrive, on an
   * error page and on another site.
   */
  function frameDocument() {
    try {
      const page = frame.contentDocument;
      const isThere = page?.defaultView && page.URL !== "about:blank";
      return isThere && page.querySelector("body") ? page : null;
    } catch {
      return null;
    }
  }

  // Runs on every look at the page: the site may also move by itself.
  function notice() {
    const page = frameDocument();
    if (!page) return;
    if (page !== known) {
      known = page;
      refs.reset();
      silence(page);
    }
    const address = new URL(withoutAccessParam(page.URL));
    if (bar.setPath(`${address.pathname}${address.search}`)) {
      onPage(address.toString());
    }
  }

  function current(): Document {
    if (mode === "shared_page") return document;
    const page = frameDocument();
    if (!page) throw new PageError("failed", "The page is not loaded.");
    notice();
    return page;
  }

  function describe(): PageInfo {
    const page = current();
    return { url: withoutAccessParam(page.URL), title: page.title };
  }

  /** Waits for another page, or another address on the same one. */
  async function arrive(
    from: { page: Document | null; url: string; loads: number },
    timeoutMs: number,
  ) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const page = frameDocument();
      const moved = page && (page !== from.page || page.URL !== from.url);
      if (moved && page.readyState !== "loading") return page;
      // Loaded, yet out of reach: the site, or the page it leads to, refuses.
      if (!page && loads > from.loads) return null;
      await wait(POLL_MS);
    }
    return undefined;
  }

  function position() {
    const page = frameDocument();
    return { page, url: page?.URL ?? "", loads };
  }

  async function start() {
    const page = await arrive(
      { page: null, url: "", loads: 0 },
      FIRST_LOAD_TIMEOUT_MS,
    );
    if (page) {
      notice();
      await settle(page);
      return;
    }
    mode = "shared_page";
    setSpectating(false);
    root.remove();
  }

  async function open(target: URL, timeoutMs: number, link?: Element) {
    if (mode === "shared_page") {
      throw new PageError(
        "refused",
        "This site cannot be opened in a second view, so the assistant stays on the User's page. Ask the User to open the page themselves.",
      );
    }
    const before = position();
    if (before.url === target.toString()) return describe();

    const deadline = Date.now() + timeoutMs;
    let page: Document | null | undefined;
    if (link && isClientRouted(link)) {
      // `click` exists on every link, whichever frame it was made in.
      (link as HTMLAnchorElement).click();
      page = await arrive(before, Math.min(ROUTER_PATIENCE_MS, timeoutMs));
    }
    if (page === undefined) {
      frame.contentWindow?.location.assign(target.toString());
      page = await arrive(before, deadline - Date.now());
    }
    if (page) {
      notice();
      await settle(page);
      return describe();
    }
    if (page === undefined) {
      throw new PageError("timeout", "The page took too long to open.");
    }
    const lost = position();
    frame.src = before.url;
    await arrive(lost, timeoutMs);
    throw new PageError(
      "refused",
      "This page cannot be opened in the assistant's view. It is back on the page before.",
    );
  }

  /** The panel, with the change that comes to wait over it, hides what is under it. */
  function roomFor(element: Element) {
    const whole = window.innerHeight - SPECTATOR_BAR;
    const dock = container.querySelector(".dock")?.getBoundingClientRect();
    if (!isSpectating || !dock?.height) return whole;
    const { left, right } = element.getBoundingClientRect();
    if (right < dock.left || left > dock.right) return whole;
    const isCardShown = container.querySelector(".change-row:not([hidden])");
    const top = dock.top - SPECTATOR_BAR - (isCardShown ? 0 : CHANGE_CARD);
    return top < LEAST_ROOM ? whole : top;
  }

  /** At the size of the User's window, whatever is seen of it. */
  function layout() {
    const { innerWidth, innerHeight } = window;
    const size = { width: `${innerWidth}px`, height: `${innerHeight}px` };
    Object.assign(frame.style, size);
    Object.assign(stage.style, size);
  }

  function setSpectating(spectating: boolean) {
    isSpectating = spectating && mode === "own_view";
    root.toggleAttribute("data-spectating", isSpectating);
    if (isSpectating) scroll.start();
    else scroll.stop();
  }

  layout();
  setSpectating(false);
  // First, so the panel stands over it.
  container.prepend(root);
  window.addEventListener("resize", layout);

  return {
    ready: start(),
    get mode() {
      return mode;
    },
    get page() {
      return current();
    },
    get loaded() {
      return mode === "own_view" ? frameDocument() : null;
    },
    get info() {
      return describe();
    },
    open,
    reload: () => frameDocument()?.defaultView?.location.reload(),
    layer,
    get isSpectating() {
      return isSpectating;
    },
    setSpectating,
    bar,
    roomFor,
    goTo: scroll.goTo,
    scrollBy: scroll.scrollBy,
    get cursor() {
      const isHeld = pointed !== null && performance.now() < pointed.until;
      return { at: cursorAt, on: isHeld ? (pointed?.element ?? null) : null };
    },
    async pointAt(element) {
      if (mode === "shared_page") return;
      const { x, y } = pointOn(element.getBoundingClientRect());
      const inside = (value: number, limit: number) =>
        Math.min(Math.max(value, 8), limit - 24);
      cursorAt = {
        x: inside(x, window.innerWidth),
        y: inside(y, window.innerHeight - SPECTATOR_BAR),
      };
      pointed = { element, until: performance.now() + CURSOR_HOLD_MS };
      if (isSpectating) await wait(CURSOR_GLIDE_MS);
    },
    destroy() {
      bar.destroy();
      scroll.stop();
      window.removeEventListener("resize", layout);
      root.remove();
    },
  };
}
