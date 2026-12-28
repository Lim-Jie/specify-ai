import type { Frame, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { seedReviewerToken } from "./reviewer-token";
import {
  ASSISTANT_SCRIPT,
  serveAssistant,
  SITE_ORIGIN,
  stubRoom,
} from "./voice-stub";
import { stubWidgetApi } from "./widget-api-stub";

const SYSTEMS = [
  {
    name: "Mac",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    keys: "Meta+d",
    aria: "Meta+D",
    hint: "⌘D mutes and unmutes.",
  },
  {
    name: "Windows",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    keys: "Control+d",
    aria: "Control+D",
    hint: "Ctrl+D mutes and unmutes.",
  },
] as const;
const [, WINDOWS] = SYSTEMS;
const MIC_BUTTON = "[aria-keyshortcuts]";

// A site with a shortcut of its own on the same key.
const SITE_PAGE = `<!doctype html>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Site</title>
  <h1>Site</h1>
  <label>Name <input></label>
  <script>
    window.siteKeys = 0;
    document.addEventListener("keydown", (event) => {
      if (event.key === "d") window.siteKeys += 1;
    });
  </script>
  ${ASSISTANT_SCRIPT}`;

type Site = Window & { siteKeys: number; lastKey: KeyboardEvent };

/**
 * What the last key press came to: whether the site heard of it, and whether
 * the browser was told to leave it, which keeps its bookmark away.
 */
async function pressKeys(page: Page, keys: string, frame: Page | Frame = page) {
  const count = () =>
    frame.evaluate(() => (window as unknown as Site).siteKeys);
  const before = await count();
  await page.keyboard.press(keys);
  return {
    isHeard: (await count()) > before,
    isPrevented: await frame.evaluate(
      () => (window as unknown as Site).lastKey.defaultPrevented,
    ),
  };
}
const TAKEN = { isHeard: false, isPrevented: true };
const LEFT_ALONE = { isHeard: true, isPrevented: false };

async function openSite(page: Page, { withAiView = false } = {}) {
  await stubWidgetApi(page);
  await seedReviewerToken(page);
  await serveAssistant(page);
  await stubRoom(page);
  await page.addInitScript((spectate) => {
    localStorage.setItem("specify_settings", JSON.stringify({ spectate }));
    // The first to hear of each key, so that nobody can keep it from us.
    addEventListener(
      "keydown",
      (event) => ((window as unknown as Site).lastKey = event),
      true,
    );
  }, withAiView);
  await page.route(`${SITE_ORIGIN}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: SITE_PAGE }),
  );
  await page.goto(SITE_ORIGIN);
  const talk = page.getByRole("button", { name: "Talk to AI" });
  await expect(talk).toBeVisible();
  return {
    talk,
    mic: page.locator(MIC_BUTTON),
    hint: page.locator(".mic-hint"),
  };
}

for (const { name, userAgent, keys, aria, hint: text } of SYSTEMS) {
  test.describe(`Microphone shortcut on ${name}`, () => {
    test.use({ userAgent });

    test("does what the button does, and is shown once per conversation", async ({
      page,
    }) => {
      const { talk, mic, hint } = await openSite(page);
      await talk.click();
      await expect(mic).toHaveAccessibleName("Mute");
      await expect(mic).toHaveAttribute("aria-keyshortcuts", aria);
      await expect(hint).toBeHidden();

      await mic.click();
      await expect(mic).toHaveAccessibleName("Unmute");
      await expect(hint).toHaveText(text);
      await expect(hint).toBeVisible();
      expect(await pressKeys(page, keys)).toEqual(TAKEN);
      await expect(mic).toHaveAccessibleName("Mute");
      await expect(hint).toBeHidden({ timeout: 10_000 });

      expect(await pressKeys(page, keys)).toEqual(TAKEN);
      await expect(mic).toHaveAccessibleName("Unmute");
      await expect(hint).toBeHidden();

      // The conversation goes on over a page load, and has been told of it.
      await page.goto(`${SITE_ORIGIN}/next`);
      await mic.click();
      await expect(mic).toHaveAccessibleName("Unmute");
      await expect(hint).toBeHidden();

      await page.getByRole("button", { name: "End the conversation" }).click();
      await talk.click();
      await mic.click();
      await expect(hint).toBeVisible();
    });
  });
}

test.describe("Microphone shortcut", () => {
  test.use({ userAgent: WINDOWS.userAgent });

  test("leaves the key alone while the button is not there to be pressed", async ({
    page,
  }) => {
    const { talk, mic } = await openSite(page);
    const panel = page.getByRole("region", { name: "Assistant" });
    const press = () => pressKeys(page, WINDOWS.keys);

    expect(await press()).toEqual(LEFT_ALONE);
    await talk.click();
    await expect(mic).toHaveAccessibleName("Mute");
    expect(await press()).toEqual(TAKEN);

    await panel.getByRole("button", { name: "Open the chat" }).click();
    const chat = page.getByRole("dialog");
    await expect(chat).toBeVisible();
    expect((await press()).isPrevented).toBe(false);
    await page.keyboard.press("Escape");
    await expect(chat).toBeHidden();

    await panel.getByRole("button", { name: "Hide the assistant" }).click();
    expect(await press()).toEqual(LEFT_ALONE);
    await page.getByRole("button", { name: "Show the assistant" }).click();
    await expect(mic).toHaveAccessibleName("Unmute");
    expect(await press()).toEqual(TAKEN);

    await panel.getByRole("button", { name: "End the conversation" }).click();
    await expect(mic).toBeHidden();
    expect(await press()).toEqual(LEFT_ALONE);
  });

  test("listens to the site's keys no longer than the conversation", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const listeners = new Set<unknown>();
      const { addEventListener, removeEventListener } = window;
      window.addEventListener = (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions,
      ) => {
        if (type === "keydown") {
          listeners.add(listener);
          const signal = typeof options === "object" ? options.signal : null;
          signal?.addEventListener("abort", () => listeners.delete(listener));
        }
        addEventListener.call(window, type, listener, options);
      };
      window.removeEventListener = (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | EventListenerOptions,
      ) => {
        if (type === "keydown") listeners.delete(listener);
        removeEventListener.call(window, type, listener, options);
      };
      Object.assign(window, { keyListeners: listeners });
    });
    const { talk, mic } = await openSite(page);
    const count = () =>
      page.evaluate(
        () =>
          (window as unknown as { keyListeners: Set<unknown> }).keyListeners
            .size,
      );
    const before = await count();
    await talk.click();
    await expect(mic).toBeVisible();
    expect(await count()).toBeGreaterThan(before);
    await page.getByRole("button", { name: "End the conversation" }).click();
    await expect.poll(count).toBe(before);
  });

  test("takes that key only, and once while it is held", async ({ page }) => {
    const { talk, mic } = await openSite(page);
    await talk.click();
    await expect(mic).toHaveAccessibleName("Mute");
    for (const keys of ["d", "Control+Shift+D", "Control+Alt+d", "Meta+d"]) {
      const { isPrevented } = await pressKeys(page, keys);
      expect(isPrevented, keys).toBe(false);
    }
    await expect(mic).toHaveAccessibleName("Mute");

    await page.keyboard.down("Control");
    for (let count = 0; count < 4; count += 1) await page.keyboard.down("d");
    await page.keyboard.up("d");
    await page.keyboard.up("Control");
    await expect(mic).toHaveAccessibleName("Unmute");
  });

  test("works from a field and from the AI view, and types nothing", async ({
    page,
  }) => {
    const { talk, mic } = await openSite(page, { withAiView: true });
    const field = page.getByLabel("Name");
    await field.fill("Ada");
    await talk.click();
    await expect(mic).toHaveAccessibleName("Mute");
    await field.focus();
    expect(await pressKeys(page, WINDOWS.keys)).toEqual(TAKEN);
    await expect(mic).toHaveAccessibleName("Unmute");
    await expect(field).toHaveValue("Ada");

    const copy = page.frameLocator('iframe[name="specify-ai-view"]');
    await copy.getByLabel("Name").click();
    const frame = page.frame("specify-ai-view");
    if (!frame) throw new Error("The AI view is not open.");
    expect(await pressKeys(page, WINDOWS.keys, frame)).toEqual(TAKEN);
    await expect(mic).toHaveAccessibleName("Mute");
  });
});

test.describe("The hint for the shortcut on a small screen", () => {
  test.use({
    userAgent: WINDOWS.userAgent,
    viewport: { width: 390, height: 760 },
  });

  test("moves nothing and stays inside", async ({ page }) => {
    const { talk, mic, hint } = await openSite(page);
    await talk.click();
    const row = mic.locator("..").getByRole("button");
    const places = async () =>
      Promise.all((await row.all()).map((button) => button.boundingBox()));
    await expect(mic).toHaveAccessibleName("Mute");
    await page.waitForTimeout(400);
    const before = await places();
    await mic.click();
    await expect(hint).toBeVisible();
    expect(await places()).toEqual(before);
    const { x = -1, width = 0 } = (await hint.boundingBox()) ?? {};
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(390);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });

  test("is not there for a finger", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright has no phones for it.");
    const phone = await browser.newContext({
      userAgent: WINDOWS.userAgent,
      viewport: { width: 390, height: 760 },
      hasTouch: true,
      isMobile: true,
    });
    const { talk, mic, hint } = await openSite(await phone.newPage());
    await talk.tap();
    await expect(mic).toHaveAccessibleName("Mute");
    await mic.tap();
    await expect(mic).toHaveAccessibleName("Unmute");
    await expect(hint).toHaveCount(1);
    await expect(hint).toBeHidden();
    await phone.close();
  });
});
