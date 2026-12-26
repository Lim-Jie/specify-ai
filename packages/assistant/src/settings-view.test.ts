import type { VoiceModels } from "@workspace/voice-protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSettingsStore } from "./settings-store.js";
import { createSettingsView } from "./settings-view.js";

const OFFERED: VoiceModels = {
  status: "ready",
  models: [
    { id: "claude-opus-5-5", name: "Opus 5.5" },
    { id: "claude-haiku-5-5", name: "Haiku 5.5" },
  ],
  defaultModel: "claude-opus-5-5",
};

function setUp(model: string | null = null) {
  const settings = createSettingsStore();
  settings.set({ model });
  const view = createSettingsView({
    settings,
    onBack: vi.fn(),
    onHide: vi.fn(),
  });
  const select = view.element.querySelector("select")!;
  return {
    settings,
    view,
    select,
    row: select.closest<HTMLElement>(".setting")!,
    pick(value: string) {
      select.value = value;
      select.dispatchEvent(new Event("change"));
    },
  };
}

const shownIn = (select: HTMLSelectElement) =>
  select.selectedOptions[0]?.textContent;

describe("the AI model in the settings", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stays away until there is something to choose", () => {
    const { row, view } = setUp();
    expect(row.hidden).toBe(true);
    view.showModels(null);
    expect(row.hidden).toBe(true);
    view.showModels(OFFERED);
    expect(row.hidden).toBe(false);
  });

  it("lists what is offered, and keeps the choice in the browser", () => {
    const { view, select, settings, pick } = setUp();
    view.showModels(OFFERED);
    expect([...select.options].map(({ text }) => text)).toEqual([
      "Opus 5.5 (default)",
      "Haiku 5.5",
    ]);
    expect(shownIn(select)).toBe("Opus 5.5 (default)");
    pick("claude-haiku-5-5");
    expect(settings.current.model).toBe("claude-haiku-5-5");
    expect(createSettingsStore().current.model).toBe("claude-haiku-5-5");
    pick("");
    expect(settings.current.model).toBeNull();
  });

  it("follows a choice made in the conversation", () => {
    const { view, select, settings } = setUp();
    view.showModels(OFFERED);
    settings.set({ model: "claude-haiku-5-5" });
    expect(shownIn(select)).toBe("Haiku 5.5");
  });

  it("shows the default for a choice that is not offered any more", () => {
    const { view, select } = setUp("claude-gone-1");
    view.showModels(OFFERED);
    expect(shownIn(select)).toBe("Opus 5.5 (default)");
  });

  it("says that the models did not load, and offers no choice", () => {
    const { view, select, row } = setUp("claude-haiku-5-5");
    view.showModels({ status: "unavailable", models: [], defaultModel: "" });
    expect(select.disabled).toBe(true);
    expect(shownIn(select)).toBe("Default");
    expect(row.textContent).toContain("The models did not load.");
    view.showModels(OFFERED);
    expect(select.disabled).toBe(false);
    expect(shownIn(select)).toBe("Haiku 5.5");
    expect(row.textContent).not.toContain("did not load");
  });
});
