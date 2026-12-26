import {
  DEFAULT_LABELS,
  readPageSecrets,
  STORAGE_KEY_TOKEN,
} from "@workspace/widget-core";
import type { HostedWidget } from "@workspace/widget/internal";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Specify } from "./options.js";
import { startSpecify } from "./start.js";
import type { VoiceModule, WidgetControls } from "./start.js";

const OPTIONS = { projectId: "proj_1", apiOrigin: "https://hub.test" };
const ACCESS_URL = "https://hub.test/api/v1/widget/access";

type Answer = { status: number; body: unknown };

/** Answers a PIN, and whether the kept token still works. */
function stubDashboard(access: Answer, feedbackStatus = 200) {
  const fetchDouble = vi.fn((url: string | URL | Request) => {
    const isAccess = url === ACCESS_URL;
    const { status, body } = isAccess
      ? access
      : { status: feedbackStatus, body: { feedback: [] } };
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal("fetch", fetchDouble);
  return fetchDouble;
}

const startWidget = vi.fn(() => ({ current: null, destroy: vi.fn() }));
let specify: Specify | null = null;

function start(path: string) {
  window.history.replaceState(null, "", path);
  specify = startSpecify(OPTIONS, { startWidget, loadVoice: vi.fn() });
}

/** Puts our menu on the page, as the Widget does. */
function mountToolbar({ createToolbar }: WidgetControls) {
  const toolbar = createToolbar?.(
    document,
    { position: "bottom-right", labels: DEFAULT_LABELS },
    {
      onStart: vi.fn(),
      onExit: vi.fn(),
      onToggleList: vi.fn(),
      onTogglePins: vi.fn(),
      onTheme: vi.fn(),
    },
  );
  if (!toolbar) throw new Error("There is no menu.");
  document.body.append(toolbar.element);
  toolbar.onMounted?.();
}

function findBox() {
  for (const host of document.querySelectorAll("[data-specify-widget]")) {
    const dialog = host.shadowRoot?.querySelector("dialog");
    if (dialog) return dialog;
  }
  return null;
}

async function waitForBox() {
  return vi.waitFor(() => {
    const box = findBox();
    if (!box) throw new Error("The box is not open.");
    return box;
  });
}

function type(box: HTMLDialogElement, value: string) {
  const field = box.querySelector("input")!;
  field.value = value;
  field.dispatchEvent(new Event("input"));
}

beforeEach(() => {
  // None of these is in jsdom.
  HTMLDialogElement.prototype.showModal = vi.fn();
  Object.assign(ShadowRoot.prototype, { adoptedStyleSheets: [] });
  vi.stubGlobal(
    "CSSStyleSheet",
    class {
      replaceSync() {}
    },
  );
});

afterEach(() => {
  specify?.destroy();
  specify = null;
  startWidget.mockClear();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  document.body.replaceChildren();
});

describe("startSpecify", () => {
  it("shows a visitor nothing and asks the dashboard nothing", () => {
    const fetchDouble = stubDashboard({ status: 200, body: {} });

    start("/");

    expect(findBox()).toBeNull();
    expect(startWidget).not.toHaveBeenCalled();
    expect(fetchDouble).not.toHaveBeenCalled();
  });

  it("starts at once in a browser that was switched on", () => {
    stubDashboard({ status: 200, body: {} });
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");

    start("/");

    expect(startWidget).toHaveBeenCalledWith(
      expect.objectContaining(OPTIONS),
      "tok_1",
      expect.anything(),
    );
  });

  it("says so and uses the default corner when the position is not one", () => {
    stubDashboard({ status: 200, body: {} });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");
    window.history.replaceState(null, "", "/");

    specify = startSpecify(
      { ...OPTIONS, position: "centre" as never },
      { startWidget, loadVoice: vi.fn() },
    );

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("`position`"));
    expect(startWidget).toHaveBeenCalledWith(
      expect.objectContaining({ position: undefined }),
      "tok_1",
      expect.anything(),
    );
    warn.mockRestore();
  });

  it("says so and goes on without custom metadata that is not an object", () => {
    stubDashboard({ status: 200, body: {} });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");
    window.history.replaceState(null, "", "/");

    specify = startSpecify(
      { ...OPTIONS, customMetadata: null as never },
      { startWidget, loadVoice: vi.fn() },
    );

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("`customMetadata`"),
    );
    expect(startWidget).toHaveBeenCalledWith(
      expect.objectContaining({ customMetadata: undefined }),
      "tok_1",
      expect.anything(),
    );
    warn.mockRestore();
  });

  it("hands the assistant the Widget's reader of the Diagnostic Trail", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response(JSON.stringify({ enabled: true }))),
    );
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");
    window.history.replaceState(null, "", "/");
    const readDiagnosticTrail = vi.fn();
    const widget: Partial<HostedWidget> = {
      feedbackItems: [],
      subscribe: () => () => undefined,
      readDiagnosticTrail,
    };
    const createAssistant = vi.fn<VoiceModule["createAssistant"]>(() => ({
      talk: vi.fn(),
      spectate: vi.fn(),
      stopSpectating: vi.fn(),
      showComment: () => false,
      destroy: vi.fn(),
    }));

    specify = startSpecify(OPTIONS, {
      startWidget(_options, _reviewerToken, controls) {
        mountToolbar(controls);
        return { current: widget as HostedWidget, destroy: vi.fn() };
      },
      loadVoice: () => Promise.resolve({ createAssistant }),
    });
    await vi.waitFor(() => {
      const talk = document.querySelector<HTMLButtonElement>(
        "[aria-label='Talk to AI']:not([hidden])",
      );
      if (!talk) throw new Error("The assistant is not on the page.");
      talk.click();
    });

    await vi.waitFor(() =>
      expect(createAssistant).toHaveBeenCalledWith(
        expect.objectContaining({ readDiagnosticTrail, readPageSecrets }),
      ),
    );
  });

  it("asks for a PIN at `?specify` and keeps the token a right one gives", async () => {
    const fetchDouble = stubDashboard({
      status: 200,
      body: { reviewerToken: "tok_2" },
    });

    start("/pricing?tab=2&specify");
    type(await waitForBox(), "k7-m2");

    await vi.waitFor(() => expect(startWidget).toHaveBeenCalledOnce());
    expect(startWidget.mock.calls[0]).toContain("tok_2");
    expect(fetchDouble).toHaveBeenCalledWith(
      ACCESS_URL,
      expect.objectContaining({ body: JSON.stringify({ pin: "K7M2" }) }),
    );
    expect(window.localStorage.getItem(STORAGE_KEY_TOKEN)).toBe("tok_2");
    expect(window.location.search).toBe("?tab=2");
    expect(findBox()).toBeNull();
  });

  it.each([
    [
      { status: 403, body: { code: "INVALID_PIN" } },
      "That PIN did not work. Try again.",
    ],
    [
      { status: 429, body: { retryAfterSeconds: 61 } },
      "Too many wrong PINs. Try again in 2 minutes.",
    ],
    [
      { status: 403, body: { error: "Origin not allowed" } },
      "Comments are not available on this site. Ask the person who sent you the PIN.",
    ],
    [{ status: 500, body: {} }, "The PIN could not be checked. Try again."],
  ])("says why a PIN did not work: %o", async (answer, message) => {
    stubDashboard(answer);

    start("/?specify");
    const box = await waitForBox();
    type(box, "K7M2");

    await vi.waitFor(() => expect(box.textContent).toContain(message));
    expect(startWidget).not.toHaveBeenCalled();
    expect(box.querySelector("input")!.value).toBe("");
  });

  it("does not ask again where the token still works", async () => {
    stubDashboard({ status: 200, body: {} });
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_1");

    start("/?specify");

    await vi.waitFor(() => expect(startWidget).toHaveBeenCalledOnce());
    expect(findBox()).toBeNull();
    expect(window.location.search).toBe("");
  });

  it("asks again where the PIN behind the token was replaced", async () => {
    stubDashboard({ status: 200, body: {} }, 403);
    window.localStorage.setItem(STORAGE_KEY_TOKEN, "tok_old");

    start("/?specify");

    await waitForBox();
    expect(startWidget).not.toHaveBeenCalled();
  });

  it("closes the box for good from its button, and for now when destroyed", async () => {
    stubDashboard({ status: 200, body: {} });

    start("/?specify");
    await waitForBox();
    specify?.destroy();
    expect(findBox()).toBeNull();
    // React mounts twice in development: the second one has to ask again.
    expect(window.location.search).toBe("?specify");

    start("/?specify");
    const box = await waitForBox();
    box.querySelector<HTMLButtonElement>("[aria-label='Close']")!.click();
    expect(findBox()).toBeNull();
    expect(window.location.search).toBe("");
  });
});
