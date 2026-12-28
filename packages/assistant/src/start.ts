import {
  DEFAULT_LABELS,
  DEFAULT_WIDGET_POSITION,
  fetchApi,
  readPageSecrets,
  SpecifyClient,
  WIDGET_POSITIONS,
} from "@workspace/widget-core";
import type {
  DiagnosticTrail,
  FeedbackItem,
  KnownSecret,
  WidgetPosition,
} from "@workspace/widget-core";
import { hasOpenPin, openAccess } from "@workspace/widget/internal";
import type {
  CreateWidgetOptions,
  HostedWidget,
} from "@workspace/widget/internal";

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
import { fetchVoiceModels } from "./voice-models.js";

export type AssistantInput = {
  shadow: ShadowRoot;
  addStyles: (css: string) => void;
  launcher: Launcher;
  position: WidgetPosition;
  projectId: string;
  apiOrigin: string;
  reviewerToken: string;
  reviewerName: string;
  settings: SettingsStore;
  widget: HostedWidget;
  /**
   * The page's console and network, as the Widget keeps them for its own
   * comments. Absent from a first file older than the voice file, which the
   * dashboard serves to every version of specify-ai.
   */
  readDiagnosticTrail?: () => DiagnosticTrail | undefined;
  /**
   * The Widget's: it knows the addresses the page had before the voice file
   * came. Absent from an older first file too.
   */
  readPageSecrets?: () => KnownSecret[];
};

export type Assistant = {
  /** Starts the conversation, or shows and hides its panel. */
  talk: () => void;
  /**
   * Opens what was said, now and earlier. Not there while the dashboard, which
   * serves the assistant, is older than this.
   */
  chats?: () => void;
  /** The Spectator view was chosen in the menu. */
  spectate: () => void;
  stopSpectating: () => void;
  /** Answers whether the comment is shown on the Spectator view. */
  showComment: (item: FeedbackItem) => boolean;
  /** Leaves the page without ending the conversation. */
  destroy: () => void;
};

/** The second file: LiveKit and everything a conversation needs. */
export type VoiceModule = {
  createAssistant: (input: AssistantInput) => Assistant;
};

/** What we put in the hands of the Widget. */
export type WidgetControls = Pick<
  CreateWidgetOptions,
  "createToolbar" | "isSelectionFocused" | "showElsewhere"
>;

type StartedWidget = {
  /** Null until it is on the page. */
  readonly current: HostedWidget | null;
  destroy: () => void;
};

type Dependencies = {
  startWidget: (
    options: SpecifyOptions,
    reviewerToken: string,
    controls: WidgetControls,
  ) => StartedWidget;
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
  const response = await fetchApi(`${apiOrigin}/api/v1/voice/config`, {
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

type OfferInput = {
  options: SpecifyOptions & { color: string };
  reviewerToken: string;
  loadVoice: Dependencies["loadVoice"];
  menu: Menu;
  settings: SettingsStore;
  widget: StartedWidget;
};

/** Puts the assistant on the menu, and loads it at the first press. */
function offerAssistant({
  options,
  reviewerToken,
  loadVoice,
  menu,
  settings,
  widget,
}: OfferInput) {
  const position =
    options.position && WIDGET_POSITIONS.includes(options.position)
      ? options.position
      : DEFAULT_WIDGET_POSITION;
  const listening = new AbortController();
  let destroyed = false;
  let assistant: Assistant | null = null;
  let loading = false;
  let unmount: (() => void) | null = null;

  function mount(reviewerName: string, onPage: HostedWidget) {
    const host = mountHost(options.color);
    const unfollow = settings.follow(({ theme }) => host.setTheme(theme));
    const launcher = menu.offerAssistant({
      onTalk: () => void run((one) => one.talk()),
      onChats: () => void run((one) => (one.chats ?? one.talk)()),
      onSpectate() {
        if (!assistant) launcher.setSpectate("opening");
        void run((one) => one.spectate());
      },
      onSelect: () => assistant?.stopSpectating(),
      listModels: () => fetchVoiceModels({ ...options, reviewerToken }),
    });

    async function run(press: (assistant: Assistant) => void) {
      if (assistant) {
        press(assistant);
        return;
      }
      if (loading) return;
      loading = true;
      launcher.setBusy(true);
      try {
        const { createAssistant } = await loadVoice();
        if (destroyed) return;
        assistant = createAssistant({
          shadow: host.shadow,
          addStyles: host.addStyles,
          launcher,
          position,
          projectId: options.projectId,
          apiOrigin: options.apiOrigin,
          reviewerToken,
          reviewerName,
          settings,
          widget: onPage,
          readDiagnosticTrail: onPage.readDiagnosticTrail,
          readPageSecrets,
        });
        press(assistant);
      } catch (error) {
        console.warn("[specify] the assistant could not be loaded:", error);
        launcher.setSpectate("off");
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
        void run((one) => one.talk());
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
        assistant?.destroy();
        assistant = null;
        resume();
      },
      { signal: listening.signal },
    );

    unmount = () => {
      assistant?.destroy();
      unfollow();
      host.remove();
    };
  }

  // After the Widget, so that the conversation's own slideover covers its button.
  Promise.all([fetchVoiceConfig(options, reviewerToken), menu.mounted])
    .then(([config]) => {
      if (!config || destroyed || !widget.current) return;
      mount(config.reviewerName, widget.current);
    })
    .catch(() => {
      // Like the Widget: without its config, the button stays away
    });

  return {
    showComment: (item: FeedbackItem) => assistant?.showComment(item) ?? false,
    destroy() {
      destroyed = true;
      listening.abort();
      unmount?.();
    },
  };
}

/** Puts the Widget and the assistant on the page of a Reviewer. */
function mountTools(
  options: SpecifyOptions & { color: string },
  reviewerToken: string,
  { startWidget, loadVoice }: Dependencies,
): Specify {
  const settings = createSettingsStore();
  const menu = createMenu({ settings, onHide: destroy });
  const widget = startWidget(options, reviewerToken, {
    createToolbar: menu.createToolbar,
    isSelectionFocused: () => settings.current.focus,
    showElsewhere: (item) => assistant.showComment(item),
  });
  void menu.mounted.then(() => {
    const onPage = widget.current;
    if (!onPage) return;
    const count = () =>
      menu.setCount(onPage.feedbackItems.filter(hasOpenPin).length);
    onPage.subscribe(count);
    count();
  });
  const assistant = offerAssistant({
    options,
    reviewerToken,
    loadVoice,
    menu,
    settings,
    widget,
  });
  function destroy() {
    assistant.destroy();
    widget.destroy();
  }
  return { destroy };
}

/** Plain JavaScript and the script tag can pass anything. */
function readPosition(position: SpecifyOptions["position"]) {
  if (position === undefined || WIDGET_POSITIONS.includes(position)) {
    return position;
  }
  console.warn(
    `[specify] \`position\` must be one of ${WIDGET_POSITIONS.join(", ")}.`,
  );
  return undefined;
}

/** Anything but an object or a function would keep the Widget off the page. */
function readCustomMetadata(option: SpecifyOptions["customMetadata"]) {
  const given: unknown = option;
  const isObject =
    typeof given === "object" && given !== null && !Array.isArray(given);
  if (given === undefined || typeof given === "function" || isObject) {
    return option;
  }
  console.warn(
    "[specify] `customMetadata` must be an object or a function. Comments are sent without it.",
  );
  return undefined;
}

/**
 * Starts the Specify Widget and the assistant for a Reviewer. For anybody
 * else, or inside the assistant's own copy of the site, nothing happens, except
 * that an address with `?specify` asks for a PIN. Starting again replaces the
 * previous instance.
 */
export function startSpecify(
  input: SpecifyOptions,
  dependencies: Dependencies,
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
    position: readPosition(input.position),
    customMetadata: readCustomMetadata(input.customMetadata),
    color: input.color ?? THEME_COLOR,
    apiOrigin: input.apiOrigin.replace(/\/$/, ""),
  };

  let tools: Specify | null = null;
  const closeAccess = openAccess(
    {
      client: new SpecifyClient({
        apiKey: options.projectId,
        apiOrigin: options.apiOrigin,
      }),
      color: options.color,
      labels: DEFAULT_LABELS,
    },
    (reviewerToken) => {
      tools = mountTools(options, reviewerToken, dependencies);
    },
  );
  const instance: Specify = {
    destroy() {
      closeAccess();
      tools?.destroy();
      if (current === instance) current = null;
    },
  };
  current = instance;
  return instance;
}
