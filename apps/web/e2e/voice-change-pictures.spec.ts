import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { stubAssistant } from "./assistant-calls";
import { seedReviewerToken } from "./reviewer-token";
import {
  ASSISTANT_SCRIPT,
  serveAssistant,
  SITE_ORIGIN,
  stubRoom,
} from "./voice-stub";
import type { WidgetApiStub } from "./widget-api-stub";
import { stubWidgetApi } from "./widget-api-stub";

// Colours that nothing else on the page has.
const GREEN = "#00c800";
/** As it is under what the dialog lays over the page. */
const SHADED_GREEN = "#006400";
const BLUE = "#0000ff";
const PURPLE = "#8000ff";
const PRIVATE = "#ff0000";

const ROWS = Array.from(
  { length: 30 },
  (_, index) => `<p style="height: 100px; margin: 0">Comment ${index + 1}</p>`,
).join("");
const block = (name: string) =>
  `<section style="height: 150px; margin-bottom: 16px"><h3 style="margin: 0">${name}</h3></section>`;

/**
 * A list that is taller than the window, with one comment of it open in a
 * dialog, whose column at the side scrolls by itself. The page is held still
 * the way dialogs do that.
 */
const SITE_PAGE = `<!doctype html>
  <title>Comments</title>
  <body style="margin: 0; font: 16px sans-serif; position: relative; overflow: hidden">
    <header style="position: sticky; top: 0; height: 56px; background: #ddd">Comments</header>
    <main style="padding: 16px 40px">${ROWS}</main>
    <div style="position: fixed; inset: 0; background: rgb(0 0 0 / 50%)"></div>
    <div role="dialog" aria-label="Comment 1" style="position: fixed; top: 60px; left: 200px; width: 800px; height: 560px; display: flex; background: #fff">
      <div style="flex: 1">Make the headline smaller</div>
      <aside style="width: 300px; box-sizing: border-box; padding: 20px; overflow-y: auto">
        ${block("Status")}
        ${block("Reviewer")}
        ${block("Browser")}
        <section data-specify-block style="height: 150px; margin-bottom: 16px; background: ${PRIVATE}">Notes of the team</section>
        ${block("Activity")}
        ${block("Links")}
      </aside>
    </div>
    <script>scrollTo(0, 900);</script>
    ${ASSISTANT_SCRIPT}
  </body>`;

type Tried = { changes: object[]; added: { ref: string }[] };

async function startConversation(page: Page) {
  const api = await stubWidgetApi(page);
  await seedReviewerToken(page);
  await serveAssistant(page);
  const room = await stubRoom(page);
  const ask = await stubAssistant(page);
  await page.route(`${SITE_ORIGIN}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: SITE_PAGE }),
  );
  await page.goto(SITE_ORIGIN);
  await page.getByRole("button", { name: "Talk to AI" }).click();
  const panel = page.getByRole("region", { name: "Assistant" });
  await panel.getByRole("button", { name: "Mute" }).click();
  room.open();
  await expect(
    panel.getByRole("button", { name: "Your connection is good." }),
  ).toBeVisible({ timeout: 10_000 });

  async function refOf(name: string) {
    const { outline } = await ask<{ outline: string }>("page.read", {
      query: name,
    });
    return outline.split(`"${name}" [`)[1]?.split("]")[0] ?? "";
  }
  const activity = await refOf("Activity");
  const tryChanges = (...edits: object[]) =>
    ask<Tried>("page.tryChanges", { edits });
  return {
    api,
    ask,
    panel,
    activity,
    refOf,
    tryChanges,
    addTimeline: () =>
      tryChanges({
        kind: "add",
        place: "before",
        target: activity,
        html: timeline(GREEN),
      }),
    draft: () =>
      ask<{ draftId: string; hasScreenshot: boolean }>("comment.draft", {
        title: "Show a timeline",
        comment: "Show when each thing happened.",
        requestType: "frontend",
        originalRequest: "Show a timeline",
      }),
  };
}

const timeline = (background: string) =>
  `<section style="height: 200px; margin-bottom: 16px; background: ${background}">Timeline</section>`;

/** The files of the last comment that was sent, by the name of their field. */
function sentFiles(api: WidgetApiStub) {
  const body = api.requestsTo("POST", "/api/v1/feedback").at(-1)?.body;
  const text = body?.toString("latin1") ?? "";
  const part =
    /name="(\w+)"; filename="[^"]*"\r\nContent-Type: [^\r]+\r\n\r\n/g;
  return new Map(
    [...text.matchAll(part)].map(({ 0: head, 1: name = "", index }) => {
      const start = index + head.length;
      const end = text.indexOf("\r\n--", start);
      return [name, Buffer.from(text.slice(start, end), "latin1")] as const;
    }),
  );
}

/** How many pixels of a picture are about of this colour. */
function countPixels(page: Page, picture: Buffer | undefined, colour: string) {
  return page.evaluate(
    async ([data, wanted]) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const pen = canvas.getContext("2d");
      if (!pen) throw new Error("There is no canvas to read from.");
      pen.drawImage(image, 0, 0);
      const pixels = pen.getImageData(0, 0, image.width, image.height).data;
      const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) =>
        parseInt(wanted.slice(at, at + 2), 16),
      );
      const isNear = (at: number, value: number) =>
        Math.abs((pixels[at] ?? 0) - value) < 24;
      let count = 0;
      for (let at = 0; at < pixels.length; at += 4) {
        if (isNear(at, red) && isNear(at + 1, green) && isNear(at + 2, blue)) {
          count += 1;
        }
      }
      return count;
    },
    [picture?.toString("base64") ?? "", colour] as const,
  );
}

/** Of the 260 by 200 pixels of the timeline, the words on it aside. */
const MOST_OF_IT = 45_000;

test.describe("The pictures of a change", () => {
  test("show it inside a dialog that scrolls, over a page that is scrolled", async ({
    page,
  }) => {
    test.slow();
    const { api, ask, addTimeline, draft } = await startConversation(page);
    await addTimeline();
    const { draftId, hasScreenshot } = await draft();
    expect(hasScreenshot).toBe(true);
    await ask("comment.save", { draftId });

    const files = sentFiles(api);
    const before = files.get("screenshot");
    const after = files.get("screenshotAfter");
    expect(await countPixels(page, after, GREEN)).toBeGreaterThan(MOST_OF_IT);
    expect(await countPixels(page, before, GREEN)).toBe(0);
    for (const picture of [before, after]) {
      expect(await countPixels(page, picture, PRIVATE)).toBe(0);
    }
  });

  test("show the page behind the dialog as far as it is scrolled", async ({
    page,
  }) => {
    test.slow();
    const { api, ask, refOf, tryChanges, draft } =
      await startConversation(page);
    await tryChanges({
      kind: "style",
      ref: await refOf("Comment 14"),
      styles: { "background-color": GREEN },
    });
    const { draftId } = await draft();
    await ask("comment.save", { draftId });
    const after = sentFiles(api).get("screenshotAfter");
    // Of the 160 by 100 pixels beside the dialog, the words on it aside.
    expect(await countPixels(page, after, SHADED_GREEN)).toBeGreaterThan(
      12_000,
    );
  });

  test("have only the last version of a change that was done over", async ({
    page,
  }) => {
    test.slow();
    const { api, ask, activity, addTimeline, tryChanges, draft } =
      await startConversation(page);
    const copy = page.frameLocator('iframe[name="specify-ai-view"]');
    const shown = copy.getByText("Timeline");
    const [first] = (await addTimeline()).added;

    const second = await tryChanges({
      kind: "replace",
      ref: first?.ref,
      html: timeline(BLUE),
    });
    expect(second.changes).toHaveLength(1);
    await expect(shown).toHaveCount(1);

    // As the assistant did before it could replace something.
    const third = await tryChanges(
      { kind: "hide", ref: second.added[0]?.ref },
      {
        kind: "add",
        place: "before",
        target: activity,
        html: timeline(PURPLE),
      },
    );
    expect(third.changes).toHaveLength(1);
    await expect(shown).toHaveCount(1);
    await expect(shown).toHaveCSS("background-color", "rgb(128, 0, 255)");

    const undone = await ask<Tried>("page.undoChanges", { which: "last" });
    expect(undone.changes).toHaveLength(1);
    await expect(shown).toHaveCSS("background-color", "rgb(0, 0, 255)");

    const { draftId } = await draft();
    await ask("comment.save", { draftId });
    const { suggestedChanges } = api.createdFeedback().at(-1) ?? {};
    expect(suggestedChanges).toMatchObject([
      { kind: "add", after: expect.stringContaining("Timeline") },
    ]);
    expect(JSON.stringify(suggestedChanges)).not.toMatch(/Hidden|0, 200, 0/);
    const after = sentFiles(api).get("screenshotAfter");
    expect(await countPixels(page, after, BLUE)).toBeGreaterThan(MOST_OF_IT);
    expect(await countPixels(page, after, GREEN)).toBe(0);
  });

  test("are left out when the change cannot be seen, and the draft says so", async ({
    page,
  }) => {
    test.slow();
    const { api, ask, panel, activity, tryChanges, draft } =
      await startConversation(page);
    await tryChanges({ kind: "style", ref: activity, styles: { order: "2" } });
    const { draftId, hasScreenshot } = await draft();
    expect(hasScreenshot).toBe(false);
    await expect(panel.getByText("No picture could be made.")).toBeVisible();
    await ask("comment.save", { draftId });
    expect([...sentFiles(api).keys()]).toEqual([]);
  });
});
