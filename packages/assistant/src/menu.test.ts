import { DEFAULT_LABELS } from "@workspace/widget-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createMenu } from "./menu.js";
import { createSettingsStore } from "./settings-store.js";

function setUp() {
  const settings = createSettingsStore();
  const onHide = vi.fn();
  const menu = createMenu({ settings, onHide });
  const actions = {
    onStart: vi.fn(),
    onExit: vi.fn(),
    onToggleList: vi.fn(),
    onTogglePins: vi.fn(),
    onTheme: vi.fn(),
  };
  const toolbar = menu.createToolbar(
    document,
    { position: "bottom-right", labels: DEFAULT_LABELS },
    actions,
  );
  const host = document.createElement("div");
  host.attachShadow({ mode: "open" }).append(toolbar.element);
  document.body.append(host);
  toolbar.onMounted?.();

  const shown = () =>
    [...toolbar.element.querySelectorAll("button")].filter(
      (button) => !button.closest("[hidden]"),
    );
  const nameOf = (button: Element) =>
    button.getAttribute("aria-label") ?? button.textContent;
  return {
    settings,
    onHide,
    menu,
    actions,
    toolbar,
    names: () => shown().map(nameOf),
    press: (name: string) => {
      const button = shown().find((one) => nameOf(one) === name);
      if (!button) throw new Error(`No button "${name}"`);
      button.click();
    },
  };
}

describe("createMenu", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.replaceChildren();
  });

  it("shows one button until it is pressed", () => {
    const { names, press } = setUp();
    expect(names()).toEqual(["Open the menu"]);
    press("Open the menu");
    expect(names()).toEqual([
      "Close the menu",
      "Select component",
      "List changes",
      "Settings",
    ]);
  });

  function offer(menu: ReturnType<typeof setUp>["menu"]) {
    const assistant = {
      onTalk: vi.fn(),
      onSpectate: vi.fn(),
      onSelect: vi.fn(),
    };
    return { ...assistant, launcher: menu.offerAssistant(assistant) };
  }

  it("puts the assistant first once it is there", () => {
    const { menu, names, press } = setUp();
    const { onTalk } = offer(menu);
    press("Open the menu");
    expect(names()).toEqual([
      "Close the menu",
      "Spectate",
      "Speak with AI",
      "Select component",
      "List changes",
      "Settings",
    ]);
    press("Speak with AI");
    expect(onTalk).toHaveBeenCalledOnce();
  });

  it("has one button for the Spectator view, which says what a press does", () => {
    const { menu, names, press } = setUp();
    const { launcher, onSpectate } = offer(menu);
    expect(names()).toEqual(["Open the menu"]);
    press("Open the menu");
    press("Spectate");
    expect(onSpectate).toHaveBeenCalledOnce();
    press("Close the menu");
    const said = (["opening", "on", "away", "off"] as const).map((state) => {
      launcher.setSpectate(state);
      return names()[1];
    });
    expect(said).toEqual([
      "Opening",
      "Stop spectating",
      "Follow changes",
      undefined,
    ]);
  });

  it("keeps that button in reach while a conversation runs, if it can work", () => {
    const { menu, names } = setUp();
    const { launcher } = offer(menu);
    launcher.setExpanded(true);
    expect(names()).toEqual(["Hide the assistant", "Spectate"]);
    launcher.setExpanded(false);
    launcher.setLive(true);
    expect(names()).toEqual(["Open the menu", "Spectate"]);
    launcher.setSpectate("unavailable");
    expect(names()).toEqual(["Open the menu"]);
  });

  it("tells the assistant before the User points at their own page", () => {
    const { actions, menu, names, press, toolbar } = setUp();
    const { launcher, onSelect } = offer(menu);
    launcher.setSpectate("on");
    press("Open the menu");
    press("Select component");
    expect(onSelect).toHaveBeenCalledBefore(actions.onStart);
    toolbar.setActive(true);
    expect(names()).toEqual(["Stop selecting"]);
  });

  it("closes itself when it starts a selection, which its button then ends", () => {
    const { actions, names, press, toolbar } = setUp();
    press("Open the menu");
    press("Select component");
    expect(actions.onStart).toHaveBeenCalledOnce();
    toolbar.setActive(true);
    expect(names()).toEqual(["Stop selecting"]);
    press("Stop selecting");
    expect(actions.onExit).toHaveBeenCalledOnce();
  });

  it("closes on a press on the page", () => {
    const { names, press } = setUp();
    press("Open the menu");
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(names()).toEqual(["Open the menu"]);
  });

  it("applies the theme and the pins that were chosen before", () => {
    createSettingsStore().set({ theme: "dark", pins: false });
    const { actions } = setUp();
    expect(actions.onTheme).toHaveBeenCalledWith("dark");
    expect(actions.onTogglePins).toHaveBeenCalledOnce();
  });

  it("changes the theme and hides the tool from the settings", () => {
    const { actions, onHide, press, settings } = setUp();
    press("Open the menu");
    press("Settings");
    press("Dark");
    expect(settings.current.theme).toBe("dark");
    expect(actions.onTheme).toHaveBeenLastCalledWith("dark");
    press("Hide");
    expect(onHide).toHaveBeenCalledOnce();
  });
});
