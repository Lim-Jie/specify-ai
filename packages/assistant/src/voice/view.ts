import { AI_VIEW_WINDOW_NAME } from "@workspace/voice-protocol";
import type { ViewMode } from "@workspace/voice-protocol";

import { withoutToken } from "../page-url.js";
import { createElement, createIconButton } from "../dom.js";
import { SPECTATOR_BAR } from "../layout.js";
import type { ElementRefs } from "./element-refs.js";
import { createLeaveGesture } from "./leave-gesture.js";
import { PageError } from "./rpc-reply.js";
import { pointOn } from "./target-cursor.js";
import type { Point } from "./target-cursor.js";

const FIRST_LOAD_TIMEOUT_MS = 20_000;
const POLL_MS = 50;
/** A click a router ignored: the address is opened directly instead. */
const ROUTER_PATIENCE_MS = 2000;
const QUIET_MS = 300;
const SETTLE_LIMIT_MS = 3000;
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
  readonly info: PageInfo;
  /** Opens an address, through `link` when the site routes in the browser. */
  open: (url: URL, timeoutMs: number, link?: Element) => Promise<PageInfo>;
  /** Holds marks drawn over the page, in its own coordinates. */
  layer: HTMLElement;
  /** Whether the User sees this copy, over the whole window. */
  readonly isSpectating: boolean;
  setSpectating: (spectating: boolean) => void;
  /** Where the assistant's cursor is, and the element it has just gone to. */
  readonly cursor: { at: Point; on: Element | null };
  /** Sends the assistant's cursor there, and waits for it when it is seen. */
  pointAt: (element: Element) => Promise<void>;
  destroy: () => void;
};

type ViewInput = {
  container: ShadowRoot;
  url: string;
  refs: ElementRefs;
  onPage: (url: string) => void;
  /** The User wants their own page back. */
  onLeave: () => void;
  /** True while something over the view takes the keys. */
  isCovered: () => boolean;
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
  onLeave,
  isCovered,
}: ViewInput): View {
  const frame = createFrame(withoutToken(url));
  const layer = createElement("div", { className: "view-layer" });
  const stage = createElement("div", { className: "view-stage" }, [
    frame,
    layer,
  ]);
  const path = createElement("span", { className: "view-path" });
  const bar = createElement("div", { className: "view-bar" }, [
    createElement("span", { className: "view-title", text: "Spectating" }),
    path,
    createElement("span", {
      className: "view-hint",
      text: "Scroll or click to go back",
    }),
    createIconButton("close", "Stop spectating", onLeave),
  ]);
  const root = createElement(
    "div",
    {
      className: "view",
      attributes: { role: "region", "aria-label": "Spectator view" },
    },
    [bar, stage],
  );

  let mode: ViewMode = "own_view";
  let isSpectating = false;
  let loads = 0;
  let known: Document | null = null;
  let cursorAt = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let pointed: { element: Element; until: number } | null = null;
  const gesture = createLeaveGesture({
    surface: stage,
    isControl: (target) => target.closest(".colour-box") !== null,
    isCovered,
    onLeave,
  });
  frame.addEventListener("load", () => {
    loads += 1;
    notice();
  });

  /** Null before the first load, on an error page and on another site. */
  function frameDocument() {
    try {
      const page = frame.contentDocument;
      return page?.defaultView && page.URL !== "about:blank" ? page : null;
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
    const address = new URL(withoutToken(page.URL));
    const shown = `${address.pathname}${address.search}`;
    if (path.textContent !== shown) {
      path.textContent = shown;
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
    return { url: withoutToken(page.URL), title: page.title };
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
    // For the popup, which stays off the bar.
    (container.host as HTMLElement).style.setProperty(
      "--bar",
      isSpectating ? `${SPECTATOR_BAR}px` : "0px",
    );
    if (isSpectating) gesture.start();
    else gesture.stop();
  }

  layout();
  setSpectating(false);
  // First, so the panel and the popup stand over it.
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
    get info() {
      return describe();
    },
    open,
    layer,
    get isSpectating() {
      return isSpectating;
    },
    setSpectating,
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
      gesture.stop();
      window.removeEventListener("resize", layout);
      root.remove();
    },
  };
}
