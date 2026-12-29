// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import type { createDrafts } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";
import { createPageHandlers } from "./page-handlers.js";
import type { Spectator } from "./spectator.js";
import { pick, showPage } from "./test-page.js";
import type { TryOut } from "./try-out.js";

afterEach(() => vi.restoreAllMocks());

/** A page whose part further down is shown once it is scrolled to. */
function setUp({ screenshot }: Partial<CommentSubject> = {}) {
  showPage('<main><h2 id="late">Shown on scroll</h2></main>');
  const steps: string[] = [];
  vi.spyOn(window, "scrollBy").mockImplementation(() => steps.push("scroll"));
  const spectator = {
    view: {
      ready: Promise.resolve(),
      roomFor: () => Infinity,
      pointAt: () => Promise.resolve(),
    },
    refs: { resolve: () => pick("#late") },
  } as unknown as Spectator;
  const tryOut = {
    requireBase: () => steps.push("hold"),
    inspect() {
      steps.push("inspect");
      return { description: "", truncated: false };
    },
    try() {
      steps.push("try");
      return { subject: null, changes: [], added: [] };
    },
    drawAhead: () => steps.push("draw"),
    settle: () => undefined,
    firstChanged: () => null,
    hasChanges: () => true,
    describe: () => ({ screenshot, suggestion: null, element: null }),
  } as unknown as TryOut;
  const drafts = {
    open: () => ({ id: "d1" }),
  } as unknown as ReturnType<typeof createDrafts<CommentSubject>>;
  return { steps, handlers: createPageHandlers({ spectator, drafts, tryOut }) };
}

describe("what the assistant can press", () => {
  it.each([
    "<button>Save</button>",
    '<a href="#">Save</a>',
    '<a href="javascript:void(0)">Save</a>',
    '<div role="button">Save</div>',
    '<form action="/search"><button>Search</button></form>',
    '<a href="/logout">Sign out</a>',
  ])("is a link to a page, and not %s", async (html) => {
    showPage(html);
    const part = pick("a, button, [role=button]");
    const pressed = vi.fn();
    part.addEventListener("click", pressed);
    const open = vi.fn();
    const spectator = {
      open,
      view: {
        ready: Promise.resolve(),
        info: { url: "https://shop.test/", title: "" },
      },
      refs: { resolve: () => part },
    } as unknown as Spectator;
    const handlers = createPageHandlers({
      spectator,
      drafts: {} as ReturnType<typeof createDrafts<CommentSubject>>,
      tryOut: { hasChanges: () => false } as TryOut,
    });
    await expect(handlers.openLink({ ref: "e1" }, 5000)).rejects.toMatchObject({
      code: "refused",
    });
    expect(pressed).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});

describe("a change that is about to be made", () => {
  it("has its element in view when the Developer looks closer", async () => {
    const { steps, handlers } = setUp();
    await handlers.inspect({ ref: "e1" }, 5000);
    expect(steps).toEqual(["hold", "scroll", "inspect"]);
  });

  it("has its element in view before it is tried, and is drawn after", async () => {
    const { steps, handlers } = setUp();
    await handlers.tryChanges(
      { edits: [{ kind: "text", ref: "e1", text: "Soon" }] },
      5000,
    );
    expect(steps).toEqual(["hold", "scroll", "try", "draw"]);
  });
});

describe("a comment that is drafted", () => {
  function draftWith(screenshot: Promise<Blob | null>) {
    const { handlers } = setUp({ screenshot });
    const said = { originalRequest: "", requestType: "frontend" } as const;
    return handlers.draftComment(
      { title: "Title", comment: "Comment", ...said },
      20,
    );
  }

  it("says whether it has a picture", async () => {
    expect(await draftWith(Promise.resolve(new Blob()))).toMatchObject({
      hasScreenshot: true,
    });
    expect(await draftWith(Promise.resolve(null))).toMatchObject({
      hasScreenshot: false,
    });
  });

  it("counts on a picture that takes long", async () => {
    expect(await draftWith(new Promise(() => undefined))).toMatchObject({
      hasScreenshot: true,
    });
  });
});
