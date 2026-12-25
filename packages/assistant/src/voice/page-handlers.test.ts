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
