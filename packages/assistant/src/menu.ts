import type {
  CreateToolbar,
  ToolbarActions,
} from "@fasterfixes/widget/internal";

import { createButton, createElement, createIcon } from "./dom.js";
import type { IconName } from "./dom.js";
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

const SPECTATE_LOOKS: Record<
  Exclude<SpectateState, "unavailable">,
  { icon: IconName; text: string }
> = {
  off: { icon: "spectate", text: "Spectate" },
  opening: { icon: "spectate", text: "Opening" },
  on: { icon: "spectateOff", text: "Stop spectating" },
  away: { icon: "follow", text: "Follow changes" },
};

/** What the assistant shows of itself on the main button and its menu. */
export type Launcher = {
  /** Holds the assistant's face while a conversation runs collapsed. */
  slot: HTMLElement;
  setBusy: (busy: boolean) => void;
  /** Whether the panel is open, which the main button then closes. */
  setExpanded: (expanded: boolean) => void;
  /** Whether a conversation is running behind a closed panel. */
  setLive: (live: boolean) => void;
  /** What the one button of the Spectator view says and does. */
  setSpectate: (state: SpectateState) => void;
  showError: (message: string) => void;
  focus: () => void;
};

export type Menu = {
  /** Puts the main button in the place of the Widget's toolbar. */
  createToolbar: CreateToolbar;
  /** Settles once the main button is on the page. */
  mounted: Promise<void>;
  /** Adds the assistant to the menu. */
  offerAssistant: (actions: AssistantActions) => Launcher;
};

type AssistantActions = {
  onTalk: () => void;
  onSpectate: () => void;
  /** The User is about to point at something on their own page. */
  onSelect: () => void;
};

type MenuInput = {
  settings: SettingsStore;
  onHide: () => void;
};

type View = "closed" | "menu" | "settings";

function createTile(icon: IconName, text: string, onPress: () => void) {
  return createButton({ className: "tile" }, onPress, [
    createIcon(icon, 26),
    createElement("span", { text }),
  ]);
}

/**
 * The one button on the page. It opens a menu with all there is: the
 * assistant, a comment on an element, the list and the settings. While one of
 * them is at work, it closes that.
 */
export function createMenu({ settings, onHide }: MenuInput): Menu {
  let view: View = "closed";
  let actions: ToolbarActions | null = null;
  let assistant: AssistantActions | null = null;
  let spectating: SpectateState = "off";
  let isSelecting = false;
  let isPanelOpen = false;
  let isLive = false;
  let arePinsShown = true;
  let settle: () => void = () => undefined;
  const mounted = new Promise<void>((resolve) => {
    settle = resolve;
  });

  const slot = createElement("span", { className: "main-slot" });
  const main = createButton(
    { className: "main", attributes: { part: "button" } },
    press,
  );
  const talk = createTile("voice", "Speak with AI", () => assistant?.onTalk());
  const narrate = createTile("microphone", "Record with your voice", () => {
    open("closed");
    actions?.onNarrate?.();
  });
  const spectate = createButton({ className: "spectate" }, () =>
    assistant?.onSpectate(),
  );
  const error = createElement("p", {
    className: "menu-error",
    attributes: { role: "alert" },
  });
  const tiles = createElement("div", {}, [
    createElement("div", { className: "tiles" }, [
      talk,
      narrate,
      createTile("select", "Select component", () => {
        open("closed");
        assistant?.onSelect();
        actions?.onStart();
      }),
      createTile("list", "List changes", () => {
        open("closed");
        actions?.onToggleList();
      }),
      createTile("settings", "Settings", () => {
        open("settings");
        settingsView.focus();
      }),
    ]),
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
    [tiles, settingsView.element],
  );
  const element = createElement("div", { className: "specify" }, [
    main,
    spectate,
    dialog,
  ]);
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || view === "closed") return;
    open("closed");
    main.focus();
  });

  function nameOf(isClosing: boolean) {
    if (isSelecting) return "Stop selecting";
    if (isPanelOpen) return "Hide the assistant";
    return isClosing ? "Close the menu" : "Open the menu";
  }

  /** In reach with the menu and the panel, and for as long as it is on. */
  function renderSpectate() {
    const isWatching = spectating !== "off";
    const isInReach = view !== "closed" || isPanelOpen || isLive || isWatching;
    const isOffered = assistant !== null && spectating !== "unavailable";
    spectate.hidden = !isOffered || !isInReach || isSelecting;
    if (spectating === "unavailable") return;
    if (spectate.dataset.state === spectating) return;
    const { icon, text } = SPECTATE_LOOKS[spectating];
    spectate.dataset.state = spectating;
    spectate.setAttribute("aria-busy", String(spectating === "opening"));
    spectate.replaceChildren(
      createIcon(icon, 18),
      createElement("span", { text }),
    );
  }

  function render() {
    const isClosing = isSelecting || isPanelOpen || view !== "closed";
    const showsFace = isLive && !isClosing;
    main.replaceChildren(
      showsFace ? slot : createIcon(isClosing ? "close" : "comment", 24),
    );
    main.toggleAttribute("data-live", showsFace);
    main.setAttribute("aria-label", nameOf(isClosing));
    main.setAttribute("aria-expanded", String(view !== "closed"));
    dialog.hidden = view === "closed";
    dialog.setAttribute(
      "aria-label",
      view === "settings" ? "Settings" : "Menu",
    );
    tiles.hidden = view !== "menu";
    settingsView.element.hidden = view !== "settings";
    // The assistant does what a narrated recording does, and more.
    talk.hidden = !assistant;
    talk.toggleAttribute("data-live", isLive);
    narrate.hidden = Boolean(assistant) || !actions?.onNarrate;
    error.hidden = !error.textContent;
    renderSpectate();
  }

  // On the window, where the Widget's own guard does not stop the press.
  function onPressElsewhere(event: PointerEvent) {
    if (!event.composedPath().includes(element)) open("closed");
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

  function focusFirst() {
    tiles.querySelector<HTMLElement>(".tile:not([hidden])")?.focus();
  }

  function press() {
    if (isSelecting) actions?.onExit();
    else if (isPanelOpen) assistant?.onTalk();
    else if (view !== "closed") open("closed");
    else {
      open("menu");
      focusFirst();
    }
  }

  render();

  return {
    mounted,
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
          talk.setAttribute("aria-busy", String(busy));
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
          renderSpectate();
        },
        showError(message) {
          error.textContent = message;
          open("menu");
        },
        focus: () => main.focus(),
      };
    },
  };
}
