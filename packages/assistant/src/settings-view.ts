import { createButton, createElement, createIcon } from "./dom.js";
import type { Settings, SettingsStore } from "./settings-store.js";

type SettingsViewInput = {
  settings: SettingsStore;
  onBack: () => void;
  /** Takes the tool off the page until it is loaded again. */
  onHide: () => void;
};

const THEMES = [
  ["light", "Light"],
  ["dark", "Dark"],
] as const;

let rows = 0;

function createRow(name: string, hint: string, control: HTMLElement) {
  rows += 1;
  const id = `specify-setting-${rows}`;
  control.setAttribute("aria-labelledby", id);
  return createElement("div", { className: "setting" }, [
    createElement("span", { className: "setting-name" }, [
      createElement("span", { text: name, attributes: { id } }),
      hint
        ? createElement("span", { className: "setting-hint", text: hint })
        : null,
    ]),
    control,
  ]);
}

/** What the Reviewer can change about the tool itself. */
export function createSettingsView({
  settings,
  onBack,
  onHide,
}: SettingsViewInput) {
  const themes = THEMES.map(([theme, text]) => ({
    theme,
    button: createButton({ text, attributes: { role: "radio" } }, () =>
      settings.set({ theme }),
    ),
  }));
  const choice = createElement(
    "div",
    { className: "choice", attributes: { role: "radiogroup" } },
    themes.map(({ button }) => button),
  );

  function createSwitch(key: "pins" | "focus" | "spectate") {
    return createButton(
      { className: "switch", attributes: { role: "switch" } },
      () => settings.set({ [key]: !settings.current[key] }),
    );
  }
  const pins = createSwitch("pins");
  const focus = createSwitch("focus");
  const spectate = createSwitch("spectate");
  const back = createButton(
    { className: "back", attributes: { "aria-label": "Back" } },
    onBack,
    [createIcon("back", 18)],
  );

  const element = createElement("div", {}, [
    createElement("div", { className: "settings-head" }, [
      back,
      createElement("span", { text: "Settings" }),
    ]),
    createRow("Theme", "", choice),
    createRow("Show comment pins", "", pins),
    createRow("Blur around a selection", "On the page and in pictures.", focus),
    createRow(
      "Spectate automatically",
      "Full screen, when you ask for a live edit.",
      spectate,
    ),
    createRow(
      "Hide this tool",
      "Until the page reloads.",
      createButton({ className: "plain", text: "Hide" }, onHide),
    ),
  ]);

  function show(current: Settings) {
    for (const { theme, button } of themes) {
      button.setAttribute("aria-checked", String(theme === current.theme));
    }
    pins.setAttribute("aria-checked", String(current.pins));
    focus.setAttribute("aria-checked", String(current.focus));
    spectate.setAttribute("aria-checked", String(current.spectate));
  }
  settings.follow(show);

  return { element, focus: () => back.focus() };
}
