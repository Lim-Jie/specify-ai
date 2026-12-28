import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { seedReviewerToken } from "./reviewer-token";
import {
  ASSISTANT_SCRIPT,
  serveAssistant,
  SITE_ORIGIN,
  stubRoom,
} from "./voice-stub";
import { stubWidgetApi } from "./widget-api-stub";

const GREEN = "rgb(97, 197, 84)";
const AMBER = "rgb(245, 191, 79)";
const RED = "rgb(255, 95, 87)";
const DIM = "rgb(102, 102, 102)";

/** A measurement has to last for 6 seconds before it is shown. */
const SHOWN_WITHIN = { timeout: 10_000 };

async function startConversation(page: Page) {
  await stubWidgetApi(page);
  await seedReviewerToken(page);
  await serveAssistant(page);
  const room = await stubRoom(page);
  await page.route(`${SITE_ORIGIN}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><title>Site</title><h1>Site</h1>${ASSISTANT_SCRIPT}`,
    }),
  );
  await page.goto(SITE_ORIGIN);
  await page.getByRole("button", { name: "Talk to AI" }).click();
  const panel = page.getByRole("region", { name: "Assistant" });
  await panel.getByRole("button", { name: "Mute" }).click();
  const colours = () =>
    panel
      .locator(".connection-bar")
      .evaluateAll((bars) => bars.map((bar) => getComputedStyle(bar).stroke));
  /** What the bars say aloud, and the colour of each one. */
  const expectBars = async (name: string, expected: string[]) => {
    await expect(panel.getByRole("button", { name })).toBeVisible(SHOWN_WITHIN);
    expect(await colours()).toEqual(expected);
  };
  return { room, panel, colours, expectBars };
}

test.describe("Connection bars", () => {
  test("fewer are lit as the connection weakens, from four green to one red", async ({
    page,
  }) => {
    test.slow();
    const { room, expectBars } = await startConversation(page);
    await expectBars("Not connected.", [DIM, DIM, DIM, DIM]);
    room.open();
    await expectBars("Your connection is good.", [GREEN, GREEN, GREEN, GREEN]);
    room.measure("GOOD");
    await expectBars("Your connection is fair.", [AMBER, AMBER, DIM, DIM]);
    room.measure("POOR");
    await expectBars("Your connection is weak.", [RED, DIM, DIM, DIM]);
    room.measure("EXCELLENT");
    await expectBars("Your connection is good.", [GREEN, GREEN, GREEN, GREEN]);
  });

  test("none is green while the browser is offline or the room is gone", async ({
    page,
    context,
  }) => {
    const { room, panel, colours, expectBars } = await startConversation(page);
    room.open();
    await expectBars("Your connection is good.", [GREEN, GREEN, GREEN, GREEN]);

    await context.setOffline(true);
    await expectBars("You are offline.", [DIM, DIM, DIM, DIM]);
    await context.setOffline(false);
    await expectBars("Your connection is good.", [GREEN, GREEN, GREEN, GREEN]);

    room.close();
    await expect(
      panel.getByText("Reconnecting", { exact: true }),
    ).toBeVisible();
    expect(await colours()).not.toContain(GREEN);
    await expectBars("The connection was lost. Reconnecting.", [
      DIM,
      DIM,
      DIM,
      DIM,
    ]);
  });
});
