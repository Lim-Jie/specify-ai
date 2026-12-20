import {
  DEFAULT_WIDGET_POSITION,
  resolveReviewerToken,
  WIDGET_POSITIONS,
} from "@fasterfixes/core";
import type { WidgetPosition } from "@fasterfixes/core";
import type { CreateWidgetOptions } from "@fasterfixes/widget/internal";

import { isAiView } from "./ai-view.js";
import { endConversation } from "./end-conversation.js";
import { mountHost } from "./host.js";
import { createMenu } from "./menu.js";
import type { Launcher, Menu } from "./menu.js";
import type { Specify, SpecifyOptions } from "./options.js";
import { takeRefresh } from "./page-refresh.js";
import { clearSession, readSession } from "./session-store.js";
import { createSettingsStore } from "./settings-store.js";
import type { SettingsStore } from "./settings-store.js";
import { THEME_COLOR } from "./theme.js";

export type VoiceInput = {
  shadow: ShadowRoot;
  addStyles: (css: string) => void;
  launcher: Launcher;
  position: WidgetPosition;
  projectId: string;
  apiOrigin: string;
  reviewerToken: string;
  reviewerName: string;
  /** Whether pictures go dark and blurred around what they are about. */
  isPictureFocused: () => boolean;
  /** Whether a live edit opens the Spectator view by itself. */
  isAutoSpectating: () => boolean;
  /** The conversation ended: the next press starts another one. */
  onEnd: () => void;
};

export type Voice = {
  togglePanel: () => void;
  /** Leaves the page without ending the conversation. */
  destroy: () => void;
};

/** The second file: LiveKit and everything a conversation needs. */
export type VoiceModule = { startVoice: (input: VoiceInput) => Voice };

/** What we put in the hands of the Widget. */
export type WidgetControls = Pick<
  CreateWidgetOptions,
  "createToolbar" | "isSelectionFocused"
>;

type Dependencies = {
  startWidget: (
    options: SpecifyOptions,
    controls: WidgetControls,
  ) => { destroy: () => void };
  loadVoice: () => Promise<VoiceModule>;
};

const INERT: Specify = { destroy: () => undefined };

let current: Specify | null = null;

export function whenBodyReady() {
  // `document.body` is typed non-null, so rely on the parser state instead.
  if (document.readyState !== "loading") return Promise.resolve();
  return new Promise<void>((resolve) => {
    document.addEventListener("DOMContentLoaded", () => resolve(), {
      once: true,
    });
  });
}

// Checked by hand rather than with the protocol's schema, which would bring Zod
// into the first file.
async function fetchVoiceConfig(
  { projectId, apiOrigin }: SpecifyOptions,
  reviewerToken: string,
) {
  const response = await fetch(`${apiOrigin}/api/v1/voice/config`, {
    headers: { "X-API-Key": projectId, "X-Reviewer-Token": reviewerToken },
  });
  const body: unknown = response.ok ? await response.json() : null;
  if (typeof body !== "object" || body === null) return null;
  if (!("enabled" in body) || body.enabled !== true) return null;
  return {
    reviewerName:
      "reviewerName" in body && typeof body.reviewerName === "string"
        ? body.reviewerName
        : "",
  };
}

type AssistantInput = {
  options: SpecifyOptions & { color: string };
  reviewerToken: string;
  loadVoice: Dependencies["loadVoice"];
  menu: Menu;
  settings: SettingsStore;
};

function startAssistant({
  options,
  reviewerToken,
  loadVoice,
  menu,
  settings,
}: AssistantInput): Specify {
  const position =
    options.position && WIDGET_POSITIONS.includes(options.position)
      ? options.position
      : DEFAULT_WIDGET_POSITION;
  const listening = new AbortController();
  let destroyed = false;
  let voice: Voice | null = null;
  let loading = false;
  let unmount: (() => void) | null = null;

  function mount(reviewerName: string) {
    const host = mountHost(options.color);
    const unfollow = settings.follow(({ theme }) => host.setTheme(theme));
    const launcher = menu.offerAssistant(() => {
      if (voice) voice.togglePanel();
      else void openVoice();
    });

    async function openVoice() {
      if (loading) return;
      loading = true;
      launcher.setBusy(true);
      try {
        const { startVoice } = await loadVoice();
        if (destroyed) return;
        voice = startVoice({
          shadow: host.shadow,
          addStyles: host.addStyles,
          launcher,
          position,
          projectId: options.projectId,
          apiOrigin: options.apiOrigin,
          reviewerToken,
          reviewerName,
          isPictureFocused: () => settings.current.focus,
          isAutoSpectating: () => settings.current.spectate,
          onEnd() {
            voice = null;
          },
        });
      } catch (error) {
        console.warn("[specify] the assistant could not be loaded:", error);
        launcher.showError("The assistant could not be loaded. Try again.");
      } finally {
        loading = false;
        launcher.setBusy(false);
      }
    }

    /** Goes on after a page load, unless that was a refresh. */
    function resume() {
      const isRefresh = takeRefresh();
      const session = readSession(options.projectId);
      if (!session) return;
      if (!isRefresh) {
        void openVoice();
        return;
      }
      clearSession();
      void endConversation(
        { ...options, reviewerToken },
        session.conversationId,
      );
    }
    resume();

    // A page restored by the back button has lost its connection.
    window.addEventListener(
      "pageshow",
      (event) => {
        if (!event.persisted) return;
        voice?.destroy();
        voice = null;
        resume();
      },
      { signal: listening.signal },
    );

    unmount = () => {
      voice?.destroy();
      unfollow();
      host.remove();
    };
  }

  // After the Widget, so that the conversation's own slideover covers its button.
  Promise.all([fetchVoiceConfig(options, reviewerToken), menu.mounted])
    .then(([config]) => {
      if (config && !destroyed) mount(config.reviewerName);
    })
    .catch(() => {
      // Like the Widget: without its config, the button stays away
    });

  return {
    destroy() {
      destroyed = true;
      listening.abort();
      unmount?.();
    },
  };
}

/**
 * Starts the Faster Fixes Widget and the assistant. Both need a Reviewer token;
 * without one, or inside the assistant's own copy of the site, nothing happens.
 * Starting again replaces the previous instance.
 */
export function startSpecify(
  input: SpecifyOptions,
  { startWidget, loadVoice }: Dependencies,
): Specify {
  if (typeof window === "undefined" || isAiView(window)) return INERT;
  current?.destroy();
  current = null;
  if (!input.projectId || !input.apiOrigin) {
    console.warn("[specify] `projectId` and `apiOrigin` are required.");
    return INERT;
  }
  const options = {
    ...input,
    color: input.color ?? THEME_COLOR,
    apiOrigin: input.apiOrigin.replace(/\/$/, ""),
  };

  // Read first: it also strips the token from the address.
  const reviewerToken = resolveReviewerToken();
  if (!reviewerToken) return INERT;

  const settings = createSettingsStore();
  const menu = createMenu({ settings, onHide: () => instance.destroy() });
  const widget = startWidget(options, {
    createToolbar: menu.createToolbar,
    isSelectionFocused: () => settings.current.focus,
  });
  const assistant = startAssistant({
    options,
    reviewerToken,
    loadVoice,
    menu,
    settings,
  });
  const instance: Specify = {
    destroy() {
      assistant.destroy();
      widget.destroy();
      if (current === instance) current = null;
    },
  };
  current = instance;
  return instance;
}
