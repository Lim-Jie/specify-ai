// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createModelPicker, formatTime } from "./model-picker.js";

describe("createModelPicker", () => {
  const onPick = vi.fn();
  const offered = [
    { id: "claude-opus-5-5", name: "Opus 5.5" },
    { id: "claude-haiku-5-5", name: "Haiku 5.5" },
    { id: "claude-next-1", name: "Next 1 Preview" },
  ];
  let picker: ReturnType<typeof createModelPicker>;
  const rows = () =>
    [...picker.element.querySelectorAll<HTMLElement>(".model-row")].map(
      (row) => `${row.getAttribute("aria-checked")} ${row.textContent}`,
    );
  const open = () =>
    picker.element.querySelector<HTMLElement>(".model-open")?.click();

  beforeEach(() => {
    onPick.mockReset();
    picker = createModelPicker({ onPick });
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).append(picker.element);
    document.body.replaceChildren(host);
  });

  it("stays away until it is known which model answers", () => {
    expect(picker.element.hidden).toBe(true);
    picker.setCurrent("claude-opus-5-5");
    expect(picker.element.hidden).toBe(false);
  });

  it("shows the last time of each model, and switches to another", () => {
    picker.setOffered(offered);
    picker.setCurrent("claude-opus-5-5");
    picker.setTime({ model: "claude-opus-5-5", firstTextMs: 1240 });
    picker.setTime({ model: "claude-haiku-5-5", firstTextMs: 610 });
    open();
    expect(rows()).toEqual([
      "true Opus 5.51.2 s",
      "false Haiku 5.50.6 s",
      "false Next 1 Preview",
    ]);
    picker.element.querySelectorAll<HTMLElement>(".model-row")[1]?.click();
    expect(onPick).toHaveBeenCalledExactlyOnceWith("claude-haiku-5-5");
  });

  it("names the one that answers while nothing is offered", () => {
    picker.setCurrent("claude-fable-5-2");
    expect(rows()).toEqual(["true Fable 5.2"]);
  });

  it("names a model of any provider, and shows its id where no list names it", () => {
    picker.setOffered([{ id: "gemini-helium", name: "Gemini Helium" }]);
    picker.setCurrent("accounts/fireworks/models/glm-5p3-flash");
    expect(rows()).toEqual([
      "false Gemini Helium",
      "true accounts/fireworks/models/glm-5p3-flash",
    ]);
  });

  it("says when a ChatGPT plan pays, and where to see its usage", () => {
    picker.setCurrent("gpt-6.1-terra");
    const plan = picker.element.querySelector<HTMLElement>(".model-plan");
    expect(plan?.hidden).toBe(true);
    picker.setPlan(true);
    expect(plan?.hidden).toBe(false);
    expect(plan?.textContent).toBe("Using ChatGPT plan. Manage usage");
    const link = plan?.querySelector("a");
    expect(link?.href).toBe("https://chatgpt.com/settings/usage");
    expect(link?.target).toBe("_blank");
  });

  it("closes on a press elsewhere", () => {
    picker.setCurrent("claude-opus-5-5");
    open();
    const list = picker.element.querySelector<HTMLElement>(".model-list");
    expect(list?.hidden).toBe(false);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(list?.hidden).toBe(true);
  });
});

it("says a time as a person would", () => {
  expect([80, 1249, 9960].map(formatTime)).toEqual(["0.1 s", "1.2 s", "10 s"]);
});
