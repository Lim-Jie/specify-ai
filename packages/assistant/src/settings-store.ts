import type { Theme } from "@fasterfixes/widget/internal";

/** What a Reviewer chose for the tool itself, kept in their browser. */
export type Settings = {
  theme: Theme;
  /** Whether the pins of the comments are on the page. */
  pins: boolean;
  /** Whether all around a selection goes dark and blurred. */
  focus: boolean;
  /** Whether the Spectator view opens by itself on a live edit. */
  spectate: boolean;
  /** The Claude model that answers, null for the one set on the dashboard. */
  model: string | null;
};

const STORAGE_KEY = "specify_settings";
const DEFAULTS: Settings = {
  theme: "light",
  pins: true,
  focus: true,
  spectate: true,
  model: null,
};

function read(): Settings {
  let stored: unknown;
  try {
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    // Storage can be blocked by the browser, or hold anything
  }
  const { theme, pins, focus, spectate, model } = (stored ?? {}) as Partial<
    Record<keyof Settings, unknown>
  >;
  return {
    theme: theme === "dark" ? "dark" : DEFAULTS.theme,
    pins: pins !== false,
    focus: focus !== false,
    spectate: spectate !== false,
    model: typeof model === "string" ? model : DEFAULTS.model,
  };
}

export type SettingsStore = {
  readonly current: Settings;
  set: (patch: Partial<Settings>) => void;
  /** Calls `listener` now and after each change. */
  follow: (listener: (settings: Settings) => void) => () => void;
};

export function createSettingsStore(): SettingsStore {
  let current = read();
  const listeners = new Set<(settings: Settings) => void>();
  return {
    get current() {
      return current;
    },
    set(patch) {
      current = { ...current, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch {
        // It holds until the page is left
      }
      for (const listener of listeners) listener(current);
    },
    follow(listener) {
      listeners.add(listener);
      listener(current);
      return () => listeners.delete(listener);
    },
  };
}
