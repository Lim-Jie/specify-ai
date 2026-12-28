import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { FeedbackItem } from "@workspace/widget-core";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { seedReviewerToken } from "./reviewer-token";
import {
  stubWidgetApi,
  WIDGET_API_ORIGIN,
  WIDGET_PROJECT_ID,
} from "./widget-api-stub";

const SITE_ORIGIN = "http://site.e2e.test";

// A site whose rows are buttons that open a panel by the address, and which
// draws the whole page anew for each change, as many a framework does.
const SITE_SCRIPT = `
  const state = { count: 0, sent: "" };
  function draw() {
    const { pathname, searchParams } = new URL(location.href);
    const row = searchParams.get("row");
    document.getElementById("app").innerHTML = pathname === "/about"
      ? '<h1>About us</h1><button data-go="/">Back home</button>'
      : '<h1>Orders</h1>' +
        '<button data-count>Pressed ' + state.count + '</button>' +
        '<ul><li><button data-go="/?row=1">Order one</button></li>' +
        '<li><button data-go="/?row=2">Order two</button></li></ul>' +
        (row ? '<aside>Details of order ' + row +
          '<button data-go="/">Close</button></aside>' : '') +
        '<button data-open>Open dialog</button>' +
        '<button data-go="/about">About</button>' +
        '<button data-leave>Whole new page</button>' +
        '<form><label>Name <input name="name" required></label>' +
        '<button>Save</button></form><output>' + state.sent + '</output>' +
        '<p><a href="/logout">Log out</a> <a href="/about">About us</a> ' +
        '<a href="/about" target="_blank">In a new tab</a></p>';
  }
  addEventListener("popstate", draw);
  addEventListener("submit", (event) => {
    if (event.target.method === "dialog") return;
    event.preventDefault();
    state.sent = "Saved " + new FormData(event.target).get("name");
    draw();
  });
  addEventListener("click", ({ target }) => {
    const button = target.closest("button");
    if (!button) return;
    const { go, count, open, leave } = button.dataset;
    if (go) history.pushState(null, "", go);
    if (count !== undefined) state.count += 1;
    if (go || count !== undefined) draw();
    if (open !== undefined) document.querySelector("dialog").showModal();
    if (leave !== undefined) location.assign("/about");
  });
  draw();
`;

const SITE_PAGE = `<!doctype html>
  <title>Orders</title>
  <body style="margin: 0; font: 16px sans-serif">
    <div id="app"></div>
    <dialog><p>Are you sure?</p><form method="dialog"><button>Close it</button></form></dialog>
    <script>${SITE_SCRIPT}</script>
    <script src="${WIDGET_API_ORIGIN}/specify.js" data-project-id="${WIDGET_PROJECT_ID}"></script>
  </body>`;

const COMMENT: FeedbackItem = {
  id: "fb_heading",
  status: "new",
  comment: "Call this page Purchases",
  pageUrl: `${SITE_ORIGIN}/`,
  clickX: 10,
  clickY: 10,
  selector: "h1",
  screenshotUrl: null,
  reviewer: { id: "e2e-reviewer", name: "E2E Reviewer" },
  createdAt: "2026-12-01T00:00:00.000Z",
  metadata: null,
  suggestedChanges: [
    {
      kind: "text",
      selector: "h1",
      label: "heading 1",
      property: null,
      before: "Orders",
      after: "Purchases",
    },
  ],
};

/** Serves the site and the assistant's built files, and opens the AI view. */
async function openAiView(page: Page) {
  await stubWidgetApi(page, { feedback: [COMMENT] });
  await seedReviewerToken(page);
  const visited: string[] = [];
  await page.route(`${SITE_ORIGIN}/**`, (route) => {
    visited.push(new URL(route.request().url()).pathname);
    return route.fulfill({ contentType: "text/html", body: SITE_PAGE });
  });
  for (const name of ["specify", "specify-voice"]) {
    await page.route(`${WIDGET_API_ORIGIN}/${name}.js`, (route) =>
      route.fulfill({
        contentType: "text/javascript; charset=utf-8",
        body: readFileSync(
          join(
            process.cwd(),
            "node_modules/specify-ai/dist",
            `${name}.iife.js`,
          ),
        ),
      }),
    );
  }
  await page.route(`${WIDGET_API_ORIGIN}/api/v1/voice/config`, (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { enabled: true, reviewerName: "E2E Reviewer" },
    }),
  );
  await page.goto(SITE_ORIGIN);
  await page.getByRole("button", { name: "Open the menu" }).click();
  await page.getByRole("button", { name: "AI view" }).click();
  const copy = page.frameLocator('iframe[name="specify-ai-view"]');
  await expect(copy.getByRole("heading", { level: 1 })).toHaveText("Purchases");
  return { copy, visited };
}

test.describe("AI view", () => {
  test("lets the Reviewer press what is on the page, and keeps the changes on it", async ({
    page,
  }) => {
    const { copy } = await openAiView(page);
    const heading = copy.getByRole("heading", { level: 1 });
    const flag = page
      .getByRole("region", { name: "AI view" })
      .getByRole("button", { name: /^Feedback: Call this page/ });
    const press = (name: string) =>
      copy.getByRole("button", { name, exact: true }).click();

    await press("Pressed 0");
    await press("Pressed 1");
    await expect(copy.getByText("Pressed 2")).toBeVisible();
    await expect(heading).toHaveText("Purchases");

    await press("Order two");
    await expect(copy.getByText("Details of order 2")).toBeVisible();
    await press("Close");
    await expect(copy.getByText("Details of order 2")).toBeHidden();
    await expect(heading).toHaveText("Purchases");

    await press("Open dialog");
    await expect(copy.getByText("Are you sure?")).toBeVisible();
    await press("Close it");
    await expect(copy.getByText("Are you sure?")).toBeHidden();

    await press("About");
    await expect(heading).toHaveText("About us");
    await expect(flag).toBeHidden();
    await press("Back home");
    await expect(heading).toHaveText("Purchases");
    await press("Whole new page");
    await expect(heading).toHaveText("About us");
    await press("Back home");
    await expect(copy.getByText("Pressed 0")).toBeVisible();
    await expect(heading).toHaveText("Purchases");

    await flag.click();
    await expect(
      page.getByRole("paragraph").filter({ hasText: COMMENT.comment }),
    ).toBeVisible();
    // The page behind the AI view was left alone.
    await expect(page.locator("#app h1")).toHaveText("Orders");
    expect(page.url()).toBe(`${SITE_ORIGIN}/`);
  });

  test("lets the Reviewer fill in a form that the site sends itself", async ({
    page,
  }) => {
    const { copy } = await openAiView(page);
    const name = copy.getByRole("textbox", { name: "Name" });
    const saved = copy.locator("output");

    await copy.getByRole("button", { name: "Save" }).click();
    await expect(name).toBeFocused();
    await expect(saved).toBeEmpty();
    await name.pressSequentially("Ada");
    await page.keyboard.press("Enter");
    await expect(saved).toHaveText("Saved Ada");
    await name.fill("Grace");
    await copy.getByRole("button", { name: "Save" }).click();
    await expect(saved).toHaveText("Saved Grace");
  });

  test("still signs nobody out and opens no window", async ({ page }) => {
    const { copy, visited } = await openAiView(page);
    const status = page
      .getByRole("region", { name: "AI view" })
      .getByRole("status");
    const windows: Page[] = [];
    page.context().on("page", (opened) => windows.push(opened));

    await copy.getByRole("link", { name: "Log out" }).click();
    await expect(status).toHaveText("This link does not open here.");
    await copy.getByRole("link", { name: "In a new tab" }).click();
    const about = copy.getByRole("link", { name: "About us" });
    await about.click({ button: "middle" });
    await expect(copy.getByText("Order one")).toBeVisible();
    await about.click({ modifiers: ["ControlOrMeta"] });
    await expect(copy.getByRole("heading", { level: 1 })).toHaveText(
      "About us",
    );
    expect(visited).not.toContain("/logout");
    expect(windows).toEqual([]);
  });
});
