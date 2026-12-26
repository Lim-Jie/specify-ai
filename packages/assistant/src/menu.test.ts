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

  it("shows only the menu while there is no assistant", () => {
    const { names, press } = setUp();
    expect(names()).toEqual(["Open the menu"]);
    press("Open the menu");
    expect(names()).toEqual([
      "Close the menu",
      "Select component",
      "List changes0",
      "Settings",
    ]);
  });

  function offer(menu: ReturnType<typeof setUp>["menu"]) {
    const assistant = {
      onTalk: vi.fn(),
      onChats: vi.fn(),
      onSpectate: vi.fn(),
      onSelect: vi.fn(),
      listModels: vi.fn().mockResolvedValue(null),
    };
    return { ...assistant, launcher: menu.offerAssistant(assistant) };
  }

  it("has a button for the assistant, and its chats in the menu", () => {
    const { menu, names, press } = setUp();
    const { onChats, onTalk } = offer(menu);
    expect(names()).toEqual(["Talk to AI", "Open the menu"]);
    press("Talk to AI");
    expect(onTalk).toHaveBeenCalledOnce();
    press("Open the menu");
    expect(names().slice(2)).toEqual([
      "Chats",
      "AI viewOff",
      "Select component",
      "List changes0",
      "Settings",
    ]);
    press("Chats");
    expect(onChats).toHaveBeenCalledOnce();
    expect(names()).toEqual(["Talk to AI", "Open the menu"]);
  });

  /** A panel that opens and closes on a press, as the assistant has it. */
  function offerPanel(menu: ReturnType<typeof setUp>["menu"]) {
    let isOpen = false;
    const offered = offer(menu);
    offered.onTalk.mockImplementation(() => {
      isOpen = !isOpen;
      offered.launcher.setExpanded(isOpen);
      offered.launcher.setLive(!isOpen);
    });
    return { ...offered, isOpen: () => isOpen };
  }

  it("folds the assistant while it is open, and gives it back after", () => {
    const { menu, names, press } = setUp();
    const { isOpen } = offerPanel(menu);
    press("Talk to AI");
    expect(names()).toEqual(["Open the menu"]);
    press("Open the menu");
    expect(isOpen()).toBe(false);
    expect(names().slice(0, 2)).toEqual([
      "Show the assistant",
      "Close the menu",
    ]);
    press("Close the menu");
    expect(isOpen()).toBe(true);
    press("Open the menu");
    press("Show the assistant");
    expect(isOpen()).toBe(true);
    expect(names()).toEqual(["Open the menu"]);
  });

  it("leaves the assistant folded while the User points at something", () => {
    const { menu, press } = setUp();
    const { isOpen } = offerPanel(menu);
    press("Talk to AI");
    press("Open the menu");
    press("Select component");
    expect(isOpen()).toBe(false);
  });

  it("says what a press on the AI view does, and locks it during a change", () => {
    const { menu, names, press, toolbar } = setUp();
    const { launcher, onSpectate } = offer(menu);
    press("Open the menu");
    press("AI viewOff");
    expect(onSpectate).toHaveBeenCalledOnce();
    press("Open the menu");
    const said = (["opening", "on", "away", "unavailable"] as const).map(
      (state) => {
        launcher.setSpectate(state);
        return names().find((name) => name.startsWith("AI view"));
      },
    );
    expect(said).toEqual([
      "AI viewOpening",
      "AI viewOn",
      "AI viewGo to change",
      undefined,
    ]);
    launcher.setSpectate("on");
    launcher.setFollowing?.(true);
    const locked = [
      ...toolbar.element.querySelectorAll<HTMLButtonElement>(".item"),
    ].filter((item) => item.disabled);
    expect(locked.map((item) => item.textContent)).toEqual([
      "AI viewFollowing",
      "Select component",
    ]);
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
