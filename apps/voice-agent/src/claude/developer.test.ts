import { describe, expect, it, vi } from "vitest";

import type { Ask, TurnOutcome } from "../brain.js";
import { Developer } from "./developer.js";

const MODEL = "claude-sonnet-5-5";
const CHANGE = {
  kind: "style",
  selector: "a",
  label: "link",
  property: "color",
  before: "#000000",
  after: "#1F3D2B",
};

/** A Developer whose Claude does `work`, on a page that shows `changes`. */
function setUp(
  work: (ask: Ask) => TurnOutcome | Promise<TurnOutcome>,
  inspect: unknown = { ok: true, data: { description: "<a>Shop</a>" } },
) {
  const shown: { changes: unknown[]; comments: string[] } = {
    changes: [],
    comments: ["Round the search button"],
  };
  const busy: boolean[] = [];
  const prompts: string[] = [];
  const developer = new Developer({
    brain: {
      ask: (ask) => {
        expect(ask.model).toBe(MODEL);
        prompts.push(ask.prompt());
        return Promise.resolve(work(ask));
      },
      warmUp: vi.fn(),
      close: vi.fn(),
    },
    login: { provider: "anthropic", kind: "local" },
    page: {
      request: (({ method }: { method: string }) =>
        Promise.resolve(
          method === "page.inspect" ? inspect : { ok: true, data: shown },
        )) as never,
    },
    onBusy: (isBusy) => busy.push(isBusy),
  });
  return { developer, shown, busy, prompts };
}

const signal = new AbortController().signal;

describe("Developer", () => {
  it("answers with what is on show and its last words only", async () => {
    const { developer, shown, busy, prompts } = setUp((ask) => {
      ask.onText("Let me try.");
      ask.onToolStart();
      shown.changes = [CHANGE];
      ask.onText("The link is ");
      ask.onText("green now.");
      return { kind: "answered" };
    });
    expect(
      await developer.help(
        { task: "Make it green.", ref: "e3", model: MODEL },
        signal,
      ),
    ).toEqual({
      kind: "done",
      changes: [CHANGE],
      report: "The link is green now.",
    });
    expect(prompts[0]).toContain("<a>Shop</a>");
    expect(prompts[0]).toContain("Nothing is changed on this page yet.");
    expect(busy).toEqual([true, false]);
  });

  it("hears what is on show from before", async () => {
    const { developer, shown, prompts } = setUp(() => ({ kind: "answered" }));
    shown.changes = [CHANGE];
    await developer.help(
      { task: "Darker.", ref: undefined, model: MODEL },
      signal,
    );
    expect(prompts[0]).toContain("link: color from #000000 to #1F3D2B");
    expect(prompts[0]).toContain("- Round the search button");
  });

  it("tells what is on show when it was cut short", async () => {
    const { developer, shown } = setUp(() => {
      shown.changes = [CHANGE];
      return { kind: "interrupted" };
    });
    expect(
      await developer.help({ task: "Green.", ref: "e3", model: MODEL }, signal),
    ).toMatchObject({ kind: "done", changes: [CHANGE] });
  });

  it("does not ask Claude on a site that can't be shown twice", async () => {
    const work = vi.fn();
    const { developer, busy } = setUp(work, {
      ok: false,
      code: "not_framed",
      message: "",
    });
    expect(
      await developer.help({ task: "Green.", ref: "e3", model: MODEL }, signal),
    ).toMatchObject({ kind: "failed" });
    expect(work).not.toHaveBeenCalled();
    expect(busy).toEqual([true, false]);
  });
});
