import { AI_VIEW_WINDOW_NAME } from "@workspace/voice-protocol";
import type { ViewMode } from "@workspace/voice-protocol";

import { withoutToken } from "../page-url.js";
import { createElement, createIconButton } from "../dom.js";
import { PANEL_COLUMN } from "../layout.js";
import type { ElementRefs } from "./element-refs.js";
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

const BAR_HEIGHT = 34;
const STACKED_BELOW = 760;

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
  /** Holds marks drawn over the page, in its own coordinates times `scale`. */
  layer: HTMLElement;
  readonly scale: number;
  readonly isSpotlight: boolean;
  setSpotlight: (shown: boolean) => void;
  /** Where the assistant's cursor is, and the element it has just gone to. */
  readonly cursor: { at: Point; on: Element | null };
  /** Sends the assistant's cursor there, and waits for it when it is seen. */
  pointAt: (element: Element) => Promise<void>;
  layout: () => void;
  destroy: () => void;
};

type ViewInput = {
  container: ShadowRoot;
  url: string;
  refs: ElementRefs;
  onSpotlightClose: () => void;
  onPage: (url: string) => void;
  /** The top of the panel, which a small screen keeps under the view. */
  panelTop: () => number;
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
 * the size of the User's window but unseen. Spotlight shows the same frame
 * smaller; it is never moved in the document, which would reload it.
 */
export function createView({
  container,
  url,
  refs,
  onSpotlightClose,
  onPage,
  panelTop,
}: ViewInput): View {
  const frame = createFrame(withoutToken(url));
  const layer = createElement("div", { className: "view-layer" });
  const stage = createElement("div", { className: "view-stage" }, [
    frame,
    layer,
  ]);
  const path = createElement("span", { className: "view-path" });
  const bar = createElement("div", { className: "view-bar" }, [
    createElement("span", {
      className: "view-title",
      text: "Assistant's view",
    }),
    path,
    createIconButton("close", "Close the assistant's view", () => {
      setSpotlight(false);
      onSpotlightClose();
    }),
  ]);
  const root = createElement(
    "div",
    {
      className: "view",
      attributes: { role: "region", "aria-label": "Assistant's view" },
    },
    [bar, stage],
  );

  let mode: ViewMode = "own_view";
  let isSpotlight = false;
  let scale = 1;
  let loads = 0;
  let known: Document | null = null;
  let cursorAt = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let pointed: { element: Element; until: number } | null = null;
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
    setSpotlight(false);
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

  function layout() {
    const { innerWidth: width, innerHeight: height } = window;
    Object.assign(frame.style, { width: `${width}px`, height: `${height}px` });
    scale = 1;
    if (isSpotlight) {
      const stacked = width < STACKED_BELOW;
      const widest = stacked
        ? width - 24
        : Math.min(760, width * 0.5, width - PANEL_COLUMN);
      const tallest = stacked
        ? Math.max(180, panelTop() - BAR_HEIGHT - 24)
        : height * 0.65;
      scale = Math.min(widest / width, tallest / height);
    }
    frame.style.transform = `scale(${scale})`;
    Object.assign(stage.style, {
      width: `${Math.round(width * scale)}px`,
      height: `${Math.round(height * scale)}px`,
    });
    // The bar is never wider than the page under it.
    root.style.width = isSpotlight ? `${Math.round(width * scale) + 2}px` : "";
    // For the popup, which stays off it.
    (container.host as HTMLElement).style.setProperty(
      "--view-height",
      isSpotlight ? `${Math.round(height * scale) + BAR_HEIGHT + 2}px` : "0px",
    );
  }

  function setSpotlight(shown: boolean) {
    isSpotlight = shown && mode === "own_view";
    root.dataset.spotlight = String(isSpotlight);
    layout();
  }

  setSpotlight(false);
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
    get scale() {
      return scale;
    },
    get isSpotlight() {
      return isSpotlight;
    },
    setSpotlight,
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
        y: inside(y, window.innerHeight),
      };
      pointed = { element, until: performance.now() + CURSOR_HOLD_MS };
      if (isSpotlight) await wait(CURSOR_GLIDE_MS);
    },
    layout,
    destroy() {
      window.removeEventListener("resize", layout);
      root.remove();
    },
  };
}
