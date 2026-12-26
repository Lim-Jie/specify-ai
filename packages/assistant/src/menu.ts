import type { VoiceModels } from "@workspace/voice-protocol";
import type { CreateToolbar, ToolbarActions } from "@workspace/widget/internal";

import { createButton, createElement, createIcon } from "./dom.js";
import { createArt, createStillBall } from "./menu-art.js";
import type { ArtName } from "./menu-art.js";
import { menuCss } from "./menu-styles.js";
import type { SettingsStore } from "./settings-store.js";
import { createSettingsView } from "./settings-view.js";

/** `away`: the User looks at a part where nothing has changed. */
export type SpectateState =
  | "off"
  | "opening"
  | "on"
  | "away"
  /** The site cannot be shown a second time. */
  | "unavailable";

const SPECTATE_WORDS: Record<SpectateState, string> = {
  off: "Off",
  opening: "Opening",
  on: "On",
  away: "Go to change",
  unavailable: "",
};

/**
 * What the assistant shows of itself on the two buttons and in the menu. The
 * dashboard serves the assistant, so a newer one also runs on a site with an
 * older `specify-ai`: what is added here has to be optional.
 */
export type Launcher = {
  /** Holds the assistant's face while a conversation runs collapsed. */
  slot: HTMLElement;
  setBusy: (busy: boolean) => void;
  /** Whether the panel is open, which the button then closes. */
  setExpanded: (expanded: boolean) => void;
  /** Whether a conversation is running behind a closed panel. */
  setLive: (live: boolean) => void;
  /** What the menu says about the Spectator view. */
  setSpectate: (state: SpectateState) => void;
  /** Whether a change is being made, which the User has to stay for. */
  setFollowing?: (following: boolean) => void;
  showError: (message: string) => void;
  focus: () => void;
};

export type Menu = {
  /** Puts the buttons in the place of the Widget's toolbar. */
  createToolbar: CreateToolbar;
  /** Settles once the buttons are on the page. */
  mounted: Promise<void>;
  /** Adds the assistant: its button, and its part of the menu. */
  offerAssistant: (actions: AssistantActions) => Launcher;
  /** How many comments have a flag on the site. */
  setCount: (count: number) => void;
};

type AssistantActions = {
  onTalk: () => void;
  onChats: () => void;
  onSpectate: () => void;
  /** The User is about to point at something on their own page. */
  onSelect: () => void;
  /** What the settings offer to choose from, null for no choice. */
  listModels: () => Promise<VoiceModels | null>;
};

type MenuInput = {
  settings: SettingsStore;
  onHide: () => void;
};

type View = "closed" | "menu" | "settings";

function createItem(art: ArtName, text: string, onPress: () => void) {
  const value = createElement("span", { className: "item-value" });
  const element = createButton({ className: "item" }, onPress, [
    createArt(art, 22),
    createElement("span", { className: "item-text", text }),
    value,
  ]);
  return { element, value };
}

/**
 * The two buttons on the page: the menu, which stays in the corner, and the
 * assistant beside it. One thing is open at a time: the menu folds the
 * assistant into its ball, and gives it back when it closes.
 */
export function createMenu({ settings, onHide }: MenuInput): Menu {
  let view: View = "closed";
  let actions: ToolbarActions | null = null;
  let assistant: AssistantActions | null = null;
  let spectating: SpectateState = "off";
  let isFollowing = false;
  let isSelecting = false;
  let isPanelOpen = false;
  let isLive = false;
  /** The menu took the place of the panel, which comes back after it. */
  let bringsBack = false;
  let arePinsShown = true;
  let settle: () => void = () => undefined;
  const mounted = new Promise<void>((resolve) => {
    settle = resolve;
  });

  const slot = createElement("span", { className: "main-slot" });
  const menuText = createElement("span", { className: "launch-text" });
  const main = createButton(
    { className: "launch main", attributes: { part: "button" } },
    press,
  );
  const speakText = createElement("span", {
    className: "launch-text",
    text: "Talk to AI",
  });
  const still = createElement("span", { className: "main-slot" }, [
    createStillBall(),
  ]);
  const speak = createButton(
    { className: "launch speak", attributes: { part: "button" } },
    () => {
      bringsBack = false;
      open("closed");
      assistant?.onTalk();
    },
    [slot, still, speakText],
  );

  const chats = createItem("chats", "Chats", () => {
    close();
    assistant?.onChats();
  });
  const spectate = createItem("view", "AI view", () => {
    close();
    assistant?.onSpectate();
  });
  const narrate = createItem("record", "Record with your voice", () => {
    open("closed");
    actions?.onNarrate?.();
  });
  const select = createItem("select", "Select component", () => {
    bringsBack = false;
    open("closed");
    assistant?.onSelect();
    actions?.onStart();
  });
  const list = createItem("list", "List changes", () => {
    bringsBack = false;
    open("closed");
    actions?.onToggleList();
  });
  const preferences = createItem("settings", "Settings", () => {
    open("settings");
    settingsView.focus();
  });
  const error = createElement("p", {
    className: "menu-error",
    attributes: { role: "alert" },
  });
  const items = createElement("div", {}, [
    chats.element,
    spectate.element,
    narrate.element,
    select.element,
    list.element,
    preferences.element,
    error,
  ]);
  const settingsView = createSettingsView({
    settings,
    onBack() {
      open("menu");
      focusFirst();
    },
    onHide,
  });
  const dialog = createElement(
    "div",
    { className: "menu", attributes: { role: "dialog" } },
    [items, settingsView.element],
  );
  const element = createElement("div", { className: "specify" }, [
    createElement("div", { className: "buttons" }, [speak, main]),
    dialog,
  ]);
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || view === "closed") return;
    close();
    main.focus();
  });

  function renderMain() {
    const isOpen = view !== "closed";
    menuText.textContent = isSelecting ? "Stop selecting" : "";
    main.toggleAttribute("data-compact", !isSelecting);
    main.title = isSelecting || isOpen ? "" : "Menu";
    main.replaceChildren(
      isSelecting || isOpen ? createIcon("close", 22) : createArt("menu", 22),
      menuText,
    );
    const name = isOpen ? "Close the menu" : "Open the menu";
    main.setAttribute("aria-label", isSelecting ? "Stop selecting" : name);
    main.setAttribute("aria-expanded", String(isOpen));
  }

  function renderSpeak() {
    // The panel stands in its place, and closes by itself.
    speak.hidden = !assistant || isSelecting || isPanelOpen;
    speak.toggleAttribute("data-compact", isLive || view !== "closed");
    still.hidden = isLive;
    speak.setAttribute(
      "aria-label",
      isLive ? "Show the assistant" : "Talk to AI",
    );
    speak.title = isLive ? "Show the assistant" : "";
  }

  function renderItems() {
    chats.element.hidden = !assistant;
    spectate.element.hidden = !assistant || spectating === "unavailable";
    spectate.element.disabled = isFollowing;
    spectate.value.textContent = isFollowing
      ? "Following"
      : SPECTATE_WORDS[spectating];
    // It is pointed at on the User's own page, which is out of sight then.
    select.element.disabled = isFollowing;
    // The assistant does what a narrated recording does, and more.
    narrate.element.hidden = Boolean(assistant) || !actions?.onNarrate;
    error.hidden = !error.textContent;
  }

  function render() {
    renderMain();
    renderSpeak();
    renderItems();
    dialog.hidden = view === "closed";
    dialog.setAttribute(
      "aria-label",
      view === "settings" ? "Settings" : "Menu",
    );
    items.hidden = view !== "menu";
    settingsView.element.hidden = view !== "settings";
  }

  // On the window, where the Widget's own guard does not stop the press.
  function onPressElsewhere(event: PointerEvent) {
    if (!event.composedPath().includes(element)) close();
  }

  function open(next: View) {
    if (next === "closed") error.textContent = "";
    if (next !== view) {
      window.removeEventListener("pointerdown", onPressElsewhere, true);
      if (next !== "closed") {
        window.addEventListener("pointerdown", onPressElsewhere, true);
      }
    }
    view = next;
    render();
  }

  function close() {
    open("closed");
    if (!bringsBack) return;
    bringsBack = false;
    if (!isPanelOpen) assistant?.onTalk();
  }

  /** Both would stand over the buttons. */
  function openMenu() {
    if (isPanelOpen) {
      assistant?.onTalk();
      bringsBack = true;
    }
    open("menu");
    // Ahead of the settings, so that they open with the models in them.
    void assistant?.listModels().then(settingsView.showModels);
  }

  function focusFirst() {
    items.querySelector<HTMLElement>(".item:not([hidden], :disabled)")?.focus();
  }

  function press() {
    if (isSelecting) {
      actions?.onExit();
      return;
    }
    if (view !== "closed") {
      close();
      return;
    }
    openMenu();
    focusFirst();
  }

  function setCount(count: number) {
    list.value.textContent = String(count);
  }

  setCount(0);
  render();

  return {
    mounted,
    setCount,
    createToolbar(_document, { position }, given) {
      actions = given;
      render();
      return {
        element,
        css: menuCss(position),
        setActive(active) {
          const hadFocus = element.contains(
            (element.getRootNode() as ShadowRoot).activeElement,
          );
          isSelecting = active;
          open("closed");
          if (active && hadFocus) main.focus();
        },
        setPinsShown(shown) {
          arePinsShown = shown;
        },
        setListShown: () => undefined,
        focus: () => main.focus(),
        focusList: () => main.focus(),
        onMounted() {
          settings.follow(({ theme, pins }) => {
            given.onTheme(theme);
            if (pins !== arePinsShown) given.onTogglePins();
          });
          settle();
        },
      };
    },
    offerAssistant(given) {
      assistant = given;
      render();
      return {
        slot,
        setBusy(busy) {
          speak.setAttribute("aria-busy", String(busy));
        },
        setExpanded(expanded) {
          isPanelOpen = expanded;
          if (expanded) open("closed");
          else render();
        },
        setLive(live) {
          isLive = live;
          render();
        },
        setSpectate(state) {
          if (state === spectating) return;
          spectating = state;
          renderItems();
        },
        setFollowing(following) {
          if (following === isFollowing) return;
          isFollowing = following;
          renderItems();
        },
        showError(message) {
          openMenu();
          error.textContent = message;
          renderItems();
        },
        focus: () => speak.focus(),
      };
    },
  };
}
