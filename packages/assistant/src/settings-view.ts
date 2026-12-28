import type { VoiceModels } from "@workspace/voice-protocol";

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

const MODEL_HINT = "From your next message.";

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
  const model = createElement("select");
  model.addEventListener("change", () =>
    settings.set({ model: model.value || null }),
  );
  const modelRow = createRow("AI model", MODEL_HINT, model);
  modelRow.append(createIcon("collapse", 14));
  modelRow.hidden = true;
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
    createRow("Open the AI view", "As soon as you speak with AI.", spectate),
    modelRow,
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
    showModel(current.model);
  }

  /** A choice that is not offered any more gives way to the default. */
  function showModel(chosen: string | null) {
    model.value = chosen ?? "";
    if (model.selectedIndex < 0) model.value = "";
  }

  let listed = "";

  /** Null takes the row away: there is nothing to choose. */
  function showModels(offered: VoiceModels | null) {
    modelRow.hidden = offered === null;
    const next = JSON.stringify(offered);
    // Filling the list again would close it under the User's hand.
    if (!offered || next === listed) return;
    listed = next;
    const { status, models, defaultModel } = offered;
    model.disabled = status !== "ready";
    modelRow
      .querySelector(".setting-hint")
      ?.replaceChildren(
        model.disabled
          ? "The models did not load. The default answers."
          : MODEL_HINT,
      );
    model.replaceChildren(
      ...models.map(({ id, name }) =>
        id === defaultModel
          ? new Option(`${name} (default)`, "")
          : new Option(name, id),
      ),
    );
    if (models.length === 0) model.append(new Option("Default", ""));
    showModel(settings.current.model);
  }
  settings.follow(show);

  return { element, focus: () => back.focus(), showModels };
}
