import type { HostedWidget } from "@workspace/widget/internal";
import { onTestFinished, vi } from "vitest";

import { createSettingsStore } from "../settings-store.js";
import { createElementRefs } from "./element-refs.js";
import { createHighlight } from "./highlight.js";
import type { Spectator } from "./spectator.js";
import { startVoice } from "./start-voice.js";
import { pick, showPage } from "./test-page.js";
import { createTrials } from "./trials.js";

/** The dashboard, which starts a conversation or goes on with one. */
export function stubDashboard() {
  let count = 0;
  const answer = (_url: string, { body }: RequestInit = {}) => {
    const asked = JSON.parse(typeof body === "string" ? body : "{}") as {
      conversationId?: string;
    };
    count += 1;
    return Promise.resolve(
      Response.json({
        conversationId: asked.conversationId ?? `conversation_${count}`,
        serverUrl: "wss://livekit.test",
        token: "token",
        model: "claude-opus-5-6",
      }),
    );
  };
  const dashboard = vi.fn(answer);
  vi.stubGlobal("fetch", dashboard);
  return dashboard;
}

/** The assistant's copy of the site, which is the page of the test itself. */
function makeSpectator(container: ShadowRoot) {
  const view = {
    ready: Promise.resolve(),
    mode: "own_view",
    page: document,
    info: { url: window.location.href, title: "Tea" },
    layer: document.createElement("div"),
    isSpectating: false,
    roomFor: () => Infinity,
    pointAt: () => Promise.resolve(),
  } as Partial<Spectator["view"]> as Spectator["view"];
  const nothing = () => undefined;
  return {
    view,
    refs: createElementRefs(),
    trials: createTrials(),
    highlight: createHighlight({ container, view, locate: () => null }),
    ready: Promise.resolve(),
    isOn: false,
    watch: nothing,
    turnOn: nothing,
    turnOff: nothing,
    comeBack: nothing,
    setDeveloperBusy: nothing,
    hold: nothing,
    follows: () => () => true,
  } as Partial<Spectator> as Spectator;
}

/**
 * Opens a page of the site, where the conversation of this tab starts or goes
 * on. What it leaves in the tab is there for the next page.
 */
export function openPage() {
  showPage('<main><h1 id="title">Tea</h1><p id="text">Words</p></main>');
  // None of these is in jsdom.
  Object.assign(document, { adoptedStyleSheets: [] });
  Object.assign(Element.prototype, {
    getAnimations: () => [],
    scrollTo: () => undefined,
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
  }));
  const shadow = document.body
    .appendChild(document.createElement("div"))
    .attachShadow({ mode: "open" });
  const spectator = makeSpectator(shadow);
  const voice = startVoice({
    shadow,
    addStyles: vi.fn(),
    launcher: {
      slot: document.createElement("span"),
      setBusy: vi.fn(),
      setExpanded: vi.fn(),
      setLive: vi.fn(),
      setSpectate: vi.fn(),
      showError: vi.fn(),
      focus: vi.fn(),
    },
    position: "bottom-right",
    projectId: "project",
    apiOrigin: "https://dashboard.test",
    reviewerToken: "token",
    reviewerName: "Ana",
    settings: createSettingsStore(),
    widget: {} as HostedWidget,
    startsWithChats: false,
    openSpectator: () => spectator,
    letGo: vi.fn(),
    onEnd: vi.fn(),
  });
  onTestFinished(voice.destroy);
  const find = (selector: string) =>
    shadow.querySelector<HTMLElement>(selector);

  return {
    voice,
    refOf: (selector: string) => spectator.refs.refOf(pick(selector)),
    press(label: string) {
      const button =
        find(`button[aria-label="${label}"]`) ??
        [...shadow.querySelectorAll("button")].find(
          ({ textContent }) => textContent === label,
        );
      if (!button) throw new Error(`There is no button "${label}".`);
      button.click();
    },
    type(text: string) {
      const field = shadow.querySelector<HTMLInputElement>("input.field");
      if (!field) throw new Error("There is nowhere to type.");
      field.value = text;
      field.form?.dispatchEvent(new Event("submit", { cancelable: true }));
    },
    /** What the panel says about the conversation itself. */
    notice: () => find(".panel .notice")?.textContent,
    /** The change that waits for a yes, or nothing. */
    question() {
      const row = find('[aria-label="Suggested change"]');
      return row?.hidden === false ? row.textContent : null;
    },
  };
}
