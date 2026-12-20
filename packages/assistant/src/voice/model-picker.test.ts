// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createModelPicker, formatTime } from "./model-picker.js";

describe("createModelPicker", () => {
  const onPick = vi.fn();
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
    picker.setCurrent("claude-opus-5-5");
    picker.setTime({ model: "claude-opus-5-5", firstTextMs: 1240 });
    picker.setTime({ model: "claude-haiku-5-5", firstTextMs: 610 });
    open();
    expect(rows()).toEqual([
      "true Opus 5.51.2 s",
      "false Sonnet 5.5",
      "false Haiku 5.50.6 s",
    ]);
    picker.element.querySelectorAll<HTMLElement>(".model-row")[2]?.click();
    expect(onPick).toHaveBeenCalledExactlyOnceWith("claude-haiku-5-5");
  });

  it("keeps a model set on the dashboard on the list", () => {
    picker.setCurrent("claude-fable-5-2");
    picker.setCurrent("claude-opus-5-5");
    expect(rows().map((row) => row.split(" ").slice(1).join(" "))).toEqual([
      "Opus 5.5",
      "Sonnet 5.5",
      "Haiku 5.5",
      "Fable 5.2",
    ]);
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
