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
function setUp() {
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
      steps.push("picture");
      return { description: "", truncated: false };
    },
    prepare: () => Promise.resolve(steps.push("picture")),
    try: () => ({ subject: null, changes: [], added: [] }),
  } as unknown as TryOut;
  const drafts = {} as ReturnType<typeof createDrafts<CommentSubject>>;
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

describe("the picture before a change", () => {
  it("is taken with the element in view when the Developer looks closer", async () => {
    const { steps, handlers } = setUp();
    await handlers.inspect({ ref: "e1" }, 5000);
    expect(steps).toEqual(["hold", "scroll", "picture"]);
  });

  it("is taken with the element in view when a change is tried", async () => {
    const { steps, handlers } = setUp();
    await handlers.tryChanges(
      { edits: [{ kind: "text", ref: "e1", text: "Soon" }] },
      5000,
    );
    expect(steps).toEqual(["hold", "scroll", "picture"]);
  });
});
