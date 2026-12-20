import { beforeEach, describe, expect, it } from "vitest";

import { createSettingsStore } from "./settings-store.js";

beforeEach(() => window.localStorage.clear());

describe("createSettingsStore", () => {
  it("starts light, with everything else on", () => {
    expect(createSettingsStore().current).toEqual({
      theme: "light",
      pins: true,
      focus: true,
      spectate: true,
      model: null,
    });
  });

  it("keeps a choice for the next page", () => {
    createSettingsStore().set({ theme: "dark", pins: false });
    expect(createSettingsStore().current).toEqual({
      theme: "dark",
      pins: false,
      focus: true,
      spectate: true,
      model: null,
    });
  });

  it.each(["not json", "5", '{"theme":"pink","pins":"no"}'])(
    "falls back to the defaults on %s",
    (stored) => {
      window.localStorage.setItem("specify_settings", stored);
      expect(createSettingsStore().current).toEqual({
        theme: "light",
        pins: true,
        focus: true,
        spectate: true,
        model: null,
      });
    },
  );

  it("tells a follower at once and on each change, until it leaves", () => {
    const store = createSettingsStore();
    const themes: string[] = [];
    const leave = store.follow(({ theme }) => themes.push(theme));
    store.set({ theme: "dark" });
    leave();
    store.set({ theme: "light" });
    expect(themes).toEqual(["light", "dark"]);
  });
});
