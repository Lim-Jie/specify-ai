import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { dragAcross } from "./area-drag";
import { RECORDING_PATH, readUploadedRecording } from "./recording-upload";
import type { UploadedRecording } from "./recording-upload";
import { seedReviewerToken } from "./reviewer-token";
import {
  stubWidgetApi,
  WIDGET_API_ORIGIN,
  WIDGET_PROJECT_ID,
} from "./widget-api-stub";
import type { WidgetApiStub } from "./widget-api-stub";

const EMBEDS = [
  { name: "React Embed", path: "/login" },
  { name: "script embed", path: "/e2e/script-embed" },
];

// Text a scenario writes into the page, so the Recording can be searched for it.
async function writeOnPage(page: Page, text: string) {
  await page.evaluate((content) => {
    const note = document.createElement("p");
    note.className = "e2e-note";
    note.textContent = content;
    document.body.appendChild(note);
  }, text);
}

async function eraseFromPage(page: Page) {
  await page.evaluate(() => {
    document.querySelectorAll(".e2e-note").forEach((note) => note.remove());
  });
}

// A node of rrweb's serialized DOM, as far as these tests read it.
type SnapshotNode = {
  type: number;
  tagName?: string;
  textContent?: string;
  childNodes?: SnapshotNode[];
};

function findElement(
  node: SnapshotNode,
  tagName: string,
): SnapshotNode | undefined {
  if (node.tagName === tagName) return node;
  for (const child of node.childNodes ?? []) {
    const found = findElement(child, tagName);
    if (found) return found;
  }
  return undefined;
}

// The text a Reviewer would read: style and script content is not page text.
function readTexts(node: SnapshotNode): string[] {
  if (["style", "script", "noscript"].includes(node.tagName ?? "")) return [];
  if (node.type === 3) return [node.textContent ?? ""];
  return (node.childNodes ?? []).flatMap(readTexts);
}

// The rrweb custom event (5) a Recording that starts at its page session's
// start carries.
function readMarker(recording: UploadedRecording | undefined) {
  const events = (recording?.events ?? []) as {
    type: number;
    data?: { tag?: string; payload?: unknown };
  }[];
  const markers = events.filter(
    ({ type, data }) => type === 5 && data?.tag === "specify/page-session",
  );
  expect(markers.length).toBeLessThanOrEqual(1);
  return markers[0]?.data?.payload;
}

function fullSnapshotTimes(recording: UploadedRecording | undefined) {
  return (recording?.events ?? [])
    .filter(({ type }) => type === 2)
    .map(({ timestamp }) => timestamp);
}

// The default line on a page open for less than 30 seconds.
const RECORDING_LINE =
  /^Includes the last (second|\d+ seconds) on this page\.$/;

/** Opens a page to add to: what is there before React has it may be dropped. */
async function openPage(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page.getByRole("button", { name: "Start feedback" }),
  ).toBeVisible();
}

async function select(page: Page, target = "h1") {
  await page.getByRole("button", { name: "Start feedback" }).click();
  await page.locator(target).click();
  // Read right after the Selection click: no recorded event may be later.
  return page.evaluate(() => Date.now());
}

// The line shows only for a Selection made once the recorder file has arrived.
async function waitForRecorder(page: Page) {
  await expect(async () => {
    await select(page);
    const isRecorded = await page
      .getByText(RECORDING_LINE)
      .waitFor({ timeout: 1000 })
      .then(
        () => true,
        () => false,
      );
    await page.getByRole("button", { name: "Cancel" }).click();
    expect(isRecorded).toBe(true);
  }).toPass();
}

async function submit(page: Page, comment: string) {
  await page.getByPlaceholder("Describe the issue...").fill(comment);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(
    page.getByRole("button", { name: `Feedback: ${comment}` }),
  ).toBeVisible();
}

/** Leaves a comment and answers its Recording, as JSON. */
async function recordComment(page: Page, api: WidgetApiStub) {
  await select(page);
  await submit(page, "The page looks wrong");
  await expect
    .poll(() => api.requestsTo("PUT", RECORDING_PATH))
    .toHaveLength(1);
  const [upload] = api.requestsTo("PUT", RECORDING_PATH);
  return readUploadedRecording(upload ?? { headers: {}, body: null }).json;
}

for (const embed of EMBEDS) {
  test.describe(`Recording upload (${embed.name})`, () => {
    test.beforeEach(async ({ page }) => {
      // The app's auth client asks for a session on load.
      await page.route("**/api/auth/get-session", (route) =>
        route.fulfill({ contentType: "application/json", body: "null" }),
      );
      await seedReviewerToken(page);
    });

    test("sends a Recording that ends at the Selection, declared at creation", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await writeOnPage(page, "Reproduced before the Selection");

      const selectedBy = await select(page);
      await submit(page, "The heading jumps");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      expect(upload?.path).toBe(
        `/api/v1/feedback/${api.createdIds()[0]}/recording`,
      );
      expect(api.createdFeedback()[0]?.recordingFollows).toBe(true);

      const recording = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      expect(recording.formatVersion).toBe("1");
      expect(recording.durationMs).toBeGreaterThan(0);
      expect(recording.durationMs).toBeLessThanOrEqual(60_000);
      // rrweb's meta event (4), then a full snapshot (2), start every Recording.
      expect(recording.events.slice(0, 2).map(({ type }) => type)).toEqual([
        4, 2,
      ]);
      expect(recording.json).toContain("Reproduced before the Selection");
      const lastEvent = recording.events.at(-1);
      expect(lastEvent?.timestamp).toBeLessThanOrEqual(selectedBy);
    });

    test("sends no secret of the page address, in the Recording or beside it", async ({
      page,
    }) => {
      const secret = "e2e-secret-value";
      const api = await stubWidgetApi(page);
      // `specify` asks for a PIN, which the token this browser has answers.
      await page.goto(`${embed.path}?reset_token=${secret}&specify`);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await page.evaluate(async () => {
        const secret = new URLSearchParams(window.location.search).get(
          "reset_token",
        );
        const fixture = document.createElement("form");
        fixture.innerHTML = `
          <a href="#top">Back to the top</a>
          <a href="/register?invited_by=${secret}">Register</a>
          <p data-specify-mask title="Private name">Private name</p>
          <input type="hidden" name="reset_token" value="${secret}" />`;
        document.body.appendChild(fixture);
        console.warn(`No route matched "${window.location.href}"`);
        const visited = encodeURIComponent(window.location.href);
        await fetch(`/e2e/visit?page=${visited}`);
      });

      await select(page);
      await submit(page, "The link is stale");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const recording = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      expect(recording.json).toContain("reset_token=%5Bredacted%5D#top");
      expect(recording.json).not.toContain(secret);
      // The event that holds the links holds masked content too.
      expect(recording.json).toContain('"title":"******* ****"');
      expect(recording.json).not.toContain("Private name");

      const [created] = api.createdFeedback();
      expect(created?.pageUrl).toContain("reset_token=%5Bredacted%5D");
      const trail = JSON.stringify(created?.diagnosticTrail);
      expect(trail).toContain("No route matched");
      expect(trail).toContain("/e2e/visit?page=");
      for (const { url, body } of api.requests) {
        expect(url).not.toContain(secret);
        expect(body?.toString() ?? "").not.toContain(secret);
      }
    });

    test("names its site alone in the Referer, whatever the site's own policy", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.addInitScript(() => {
        // The first element of the head, before anything asks for something.
        new MutationObserver((_, observer) => {
          if (!document.querySelector("head")) return;
          observer.disconnect();
          const policy = document.createElement("meta");
          policy.name = "referrer";
          policy.content = "unsafe-url";
          document.head.prepend(policy);
        }).observe(document, { childList: true, subtree: true });
      });
      await page.goto(`${embed.path}?tab=e2e-tab`);

      await select(page);
      await submit(page, "The title is cut");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const referers = api.requests.map(({ headers }) => headers.referer);
      expect(new Set(referers)).toEqual(
        new Set([`${new URL(page.url()).origin}/`]),
      );
    });

    test("sends no secret that the page shows, and keeps the pin on what shows it", async ({
      page,
    }) => {
      const secret = "e2e-secret-value";
      const api = await stubWidgetApi(page);
      const show = () =>
        page.evaluate(() => {
          const code = new URLSearchParams(window.location.search).get("token");
          const line = document.createElement("p");
          line.dataset.e2e = "note";
          line.setAttribute("aria-label", `Code ${code}`);
          line.textContent = `Your one-time code, valid for ten minutes: ${code}`;
          document.body.appendChild(line);
        });
      await page.goto(`${embed.path}?token=${secret}`);
      await show();

      await select(page, "[data-e2e=note]");
      await submit(page, "The code wraps");

      const [created] = api.createdFeedback();
      // Found by its place alone, and by what it says without the secret.
      expect(created?.selector).toBe("body > p");
      expect(created?.metadata?.nearbyText).toContain(
        "ten minutes: [redacted]",
      );
      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const recording = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      expect(recording.json).toContain("ten minutes: [redacted]");
      expect(recording.json).not.toContain("e2e-sec");
      for (const { body } of api.requests) {
        expect(body?.toString() ?? "").not.toContain("e2e-sec");
      }

      await page.goto(`${embed.path}?token=an0ther-secret-value`);
      await show();
      await expect(
        page.getByRole("button", { name: "Feedback: The code wraps" }),
      ).toBeVisible();
    });

    test("records no secret in the address of a frame", async ({ page }) => {
      const api = await stubWidgetApi(page);
      await page.route("**/e2e/frame?*", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<a href="#top">Top of the frame</a>',
        }),
      );
      await openPage(page, embed.path);
      await page.evaluate(() => {
        const frame = document.createElement("iframe");
        frame.src = "/e2e/frame?token=secret-of-frame";
        document.body.appendChild(frame);
        return new Promise((resolve) => {
          frame.addEventListener("load", resolve);
        });
      });

      const json = await recordComment(page, api);
      expect(json).toContain("Top of the frame");
      expect(json).toContain("/e2e/frame?token=%5Bredacted%5D#top");
      expect(json).not.toContain("secret-of-frame");
    });

    test("records no secret in a link to another page, nor what repeats it", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await openPage(page, embed.path);
      await page.evaluate(() => {
        document.body.insertAdjacentHTML(
          "beforeend",
          `<p>The code is 5ecret-of-link</p>
          <a href="/e2e/invite?token=5ecret-of-link&team=7">Invite</a>
          <form action="https://other.example/join?key=5ecret-of-form"></form>`,
        );
      });

      const json = await recordComment(page, api);
      expect(json).toContain("/e2e/invite?token=%5Bredacted%5D&team=7");
      expect(json).toContain("https://other.example/join?key=%5Bredacted%5D");
      expect(json).toContain("The code is [redacted]");
      expect(json).not.toContain("5ecret-of");
    });

    test("keeps the picture that a link names with its secret", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await openPage(page, embed.path);
      const picture = "/e2e/cat.png?signature=5ecret-of-file";
      await page.evaluate((address) => {
        document.body.insertAdjacentHTML(
          "beforeend",
          `<a href="${address}"><img alt="Cat" src="${address}"></a>`,
        );
      }, picture);

      const json = await recordComment(page, api);
      expect(json).toMatch(
        /"src":"[^"]*\/e2e\/cat\.png\?signature=5ecret-of-file"/,
      );
      expect(json).toContain("/e2e/cat.png?signature=%5Bredacted%5D");
    });

    test("records no secret that was in the address between two events", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await waitForRecorder(page);
      await page.evaluate(() => {
        const { href } = window.location;
        history.pushState(null, "", "?code=5ecret-of-callback");
        history.replaceState(null, "", href);
        document.body.insertAdjacentHTML(
          "beforeend",
          '<a href="/e2e/register?from=5ecret-of-callback">Register</a>',
        );
      });

      const json = await recordComment(page, api);
      expect(json).toContain("/e2e/register?from=[redacted]");
      expect(json).not.toContain("5ecret-of-callback");
    });

    test("sends no secret in the path of the address", async ({ page }) => {
      const secret = "4f1a9c0be27d4f1a";
      const api = await stubWidgetApi(page);
      await openPage(page, embed.path);
      await page.evaluate((token) => {
        history.pushState(null, "", `/invite/${token}`);
        document.body.insertAdjacentHTML(
          "beforeend",
          '<a href="#top">Back to the top</a>',
        );
        console.warn(`No route matched "${window.location.href}"`);
      }, secret);

      const json = await recordComment(page, api);
      expect(json).toContain("/invite/%5Bredacted%5D#top");
      expect(json).not.toContain(secret);
      expect(api.createdFeedback()[0]?.pageUrl).toMatch(
        /\/invite\/%5Bredacted%5D$/,
      );
      for (const { url, body } of api.requests) {
        expect(url).not.toContain(secret);
        expect(body?.toString() ?? "").not.toContain(secret);
      }
    });

    test("sends a Recording that ends at an area Selection", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await page.getByRole("button", { name: "Start feedback" }).click();
      await dragAcross(page, { x: 40, y: 40 }, { x: 240, y: 160 });
      const selectedBy = await page.evaluate(() => Date.now());
      await submit(page, "The gap is too wide");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      expect(api.createdFeedback()[0]?.recordingFollows).toBe(true);
      expect(api.createdFeedback()[0]?.metadata?.selection).toHaveProperty(
        "area",
      );
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const recording = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      expect(recording.events.at(-1)?.timestamp).toBeLessThanOrEqual(
        selectedBy,
      );
    });

    test("states in the comment form that the Recording is included, with its real duration", async ({
      page,
    }) => {
      await stubWidgetApi(page);
      await page.goto(embed.path);

      await select(page);

      const line = page.getByText(RECORDING_LINE);
      await expect(line).toBeVisible();
      // Muted text between the comment field and the buttons, with no control.
      expect(
        await line.evaluate((node) => ({
          tagName: node.tagName,
          controls: node.querySelectorAll("a, button, input, label").length,
        })),
      ).toEqual({ tagName: "P", controls: 0 });
      const field = await page
        .getByPlaceholder("Describe the issue...")
        .boundingBox();
      const lineBox = await line.boundingBox();
      const button = await page
        .getByRole("button", { name: "Submit" })
        .boundingBox();
      expect(lineBox?.y).toBeGreaterThan(
        (field?.y ?? 0) + (field?.height ?? 0) - 1,
      );
      expect((lineBox?.y ?? 0) + (lineBox?.height ?? 0)).toBeLessThanOrEqual(
        (button?.y ?? 0) + 1,
      );
    });

    test("gives each Feedback its own Recording, without the comment mode", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);

      await select(page);
      // Shown and removed while the form is open: in no Recording, the next
      // one's snapshot included.
      await writeOnPage(page, "While the form is open");
      await page.waitForTimeout(100);
      await eraseFromPage(page);
      await submit(page, "First");
      await writeOnPage(page, "Between the two");

      // The first Feedback's pin now covers the heading.
      await select(page, ".e2e-note");
      await submit(page, "Second");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(2);
      const ids = api.createdIds();
      const uploads = api.requestsTo("PUT", RECORDING_PATH);
      expect(uploads.map(({ path }) => path)).toEqual(
        ids.map((id) => `/api/v1/feedback/${id}/recording`),
      );
      const [first, second] = uploads.map((upload) =>
        readUploadedRecording(upload),
      );
      expect(first?.json).not.toContain("While the form is open");
      expect(second?.json).not.toContain("While the form is open");
      expect(first?.json).not.toContain("Between the two");
      expect(second?.json).toContain("Between the two");
    });

    test("holds no typed value, no masked or blocked content and none of the Widget", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await page.evaluate(() => {
        const fixture = document.createElement("div");
        fixture.innerHTML = `
          <input id="e2e-input" />
          <textarea id="e2e-textarea"></textarea>
          <select id="e2e-select">
            <option value="">Choose</option>
            <option value="picked-option">Picked option</option>
          </select>
          <div id="e2e-editable" contenteditable="true"></div>
          <button type="button" role="combobox">Picked in a combobox</button>
          <button type="button" aria-haspopup="listbox">Picked in a listbox</button>
          <div data-input-otp-container><span>739-one-time-code</span></div>
          <section data-specify-mask>Masked secret <strong>nested secret</strong></section>
          <div data-specify-block style="width: 120px; height: 48px">Blocked secret</div>
        `;
        document.body.prepend(fixture);
      });
      await page.locator("#e2e-input").fill("typed-in-input");
      await page.locator("#e2e-textarea").fill("typed-in-textarea");
      await page.locator("#e2e-select").selectOption("picked-option");
      await page.locator("#e2e-editable").click();
      await page.keyboard.type("typed-in-editable");

      await select(page);
      await submit(page, "Private content");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const { events, json } = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      for (const typed of [
        "typed-in-input",
        "typed-in-textarea",
        "typed-in-editable",
        "Picked in a combobox",
        "Picked in a listbox",
        "739-one-time-code",
      ]) {
        expect(json).not.toContain(typed);
      }
      // The Reviewer's changes to a field are recorded, with no value.
      const inputs = (
        events as { type: number; data?: { source?: number; text?: string } }[]
      ).filter(({ type, data }) => type === 3 && data?.source === 5);
      expect(inputs.length).toBeGreaterThan(0);
      for (const { data } of inputs) expect(data?.text).toMatch(/^\**$/);
      expect(json).not.toContain('"selected":true');

      expect(json).not.toContain("Masked secret");
      expect(json).not.toContain("nested secret");
      expect(json).toContain("****** ******");
      expect(json).not.toContain("Blocked secret");
      expect(json).toContain('"rr_width":"120px","rr_height":"48px"');

      expect(json).not.toContain("data-specify-widget");
      expect(json).not.toContain("Start feedback");
      expect(json).not.toContain("Private content");
    });

    test("masks the names, web components and frames of masked content, at first and later", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.addInitScript(() => {
        // This runs in the fixture's own frame too.
        if (window !== window.top) return;
        document.addEventListener("DOMContentLoaded", () => {
          const fixture = document.createElement("section");
          fixture.id = "e2e-masked";
          fixture.setAttribute("data-specify-mask", "");
          fixture.setAttribute("aria-label", "Private at first");
          fixture.innerHTML = `
            <img alt="Private at first" title="Private at first" style="width: 37px" />
            <input placeholder="Private at first" type="submit" value="Private at first" />
            <a href="mailto:private-at-first@example.com" data-name="Private at first">Link</a>
            <e2e-card></e2e-card>
            <form name="host"><input name="matches" /><input name="parentNode" /></form>
            <iframe srcdoc="<p title='Private at first'>Private at first</p>"></iframe>
          `;
          const root = fixture
            .querySelector("e2e-card")
            ?.attachShadow({ mode: "open" });
          if (root)
            root.innerHTML = '<p title="Private at first">Private at first</p>';
          const token = document.createElement("input");
          token.type = "hidden";
          token.value = "Private at first";
          const slots = document.createElement("e2e-slots");
          slots.attachShadow({ mode: "open" }).innerHTML =
            "<div data-specify-mask><slot></slot></div>";
          slots.innerHTML =
            '<p title="Private at first">Private at first</p>Private at first';
          document.body.prepend(fixture, token, slots);
        });
      });
      await page.goto(embed.path);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await expect(
        page.frameLocator("#e2e-masked iframe").locator("p"),
      ).toBeVisible();
      await waitForRecorder(page);
      await page.evaluate(() => {
        const fixture = document.querySelector("#e2e-masked");
        const frame = fixture?.querySelector("iframe")?.contentDocument;
        const root = fixture?.querySelector("e2e-card")?.shadowRoot;
        const slots = document.querySelector("e2e-slots");
        fixture?.setAttribute("aria-label", "Private later");
        slots?.querySelector("p")?.setAttribute("title", "Private later");
        for (const parent of [fixture, root, frame?.body, slots]) {
          const added = document.createElement("i");
          added.className = "e2e-added";
          added.title = "Private later";
          added.textContent = "Private later";
          parent?.append(added);
        }
        const text = root?.querySelector("p")?.firstChild;
        if (text) text.nodeValue = "Private later";
      });

      await select(page);
      await submit(page, "Masked names");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const { json } = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      expect(json).not.toMatch(/private.(at.first|later)/i);
      // All of it was recorded, with its looks.
      expect(json).toContain('"alt":"******* ** *****"');
      expect(json).toContain("width: 37px");
      expect(json).toContain('"tagName":"e2e-card"');
      expect(json).toContain('"isAttachIframe":true');
      expect(json.match(/"class":"e2e-added"/g)?.length).toBeGreaterThanOrEqual(
        4,
      );
    });

    test("masks all page text under data-specify-mask on the body", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          document.body.setAttribute("data-specify-mask", "");
        });
      });
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await writeOnPage(page, "Added after the snapshot");

      await select(page);
      await submit(page, "All text masked");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const [upload] = api.requestsTo("PUT", RECORDING_PATH);
      const { events, json } = readUploadedRecording(
        upload ?? { headers: {}, body: null },
      );
      const snapshot = events.find(({ type }) => type === 2) as
        | { data: { node: SnapshotNode } }
        | undefined;
      const body = snapshot && findElement(snapshot.data.node, "body");
      expect(body).toBeDefined();
      const texts = body ? readTexts(body) : [];
      expect(texts.join("").trim()).not.toBe("");
      for (const text of texts) expect(text).toMatch(/^[\s*]*$/);
      expect(json).not.toContain("Added after the snapshot");
    });

    test("closes the form without waiting for the upload", async ({ page }) => {
      const api = await stubWidgetApi(page, { recording: "hang" });
      await page.goto(embed.path);

      await select(page);
      await submit(page, "Never answered");

      await expect(page.getByPlaceholder("Describe the issue...")).toBeHidden();
      expect(api.requestsTo("PUT", RECORDING_PATH)).toHaveLength(1);
    });

    test("marks a Recording that starts at the page load, with a same-origin referrer's path", async ({
      page,
      baseURL,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path, {
        referer: `${baseURL ?? ""}/pricing?token=from-the-referrer`,
      });

      await select(page);
      await submit(page, "Right after the load");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const recording = readUploadedRecording(
        api.requestsTo("PUT", RECORDING_PATH)[0] ?? { headers: {}, body: null },
      );
      expect(recording.durationMs).toBeLessThan(30_000);
      expect(readMarker(recording)).toEqual({
        navigationType: "load",
        referrerPath: "/pricing",
      });
      // Right after the meta event and the full snapshot.
      expect(recording.events[2]?.type).toBe(5);
      expect(recording.json).not.toContain("from-the-referrer");
    });

    test("marks a reload and never records an external referrer", async ({
      page,
    }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path, {
        referer: "https://elsewhere.example/search?q=shop",
      });
      await page.reload();

      await select(page);
      await submit(page, "After a reload");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const recording = readUploadedRecording(
        api.requestsTo("PUT", RECORDING_PATH)[0] ?? { headers: {}, body: null },
      );
      expect(readMarker(recording)).toEqual({ navigationType: "reload" });
      expect(recording.json).not.toContain("elsewhere.example");
    });

    test("keeps an in-app route change in one Recording", async ({ page }) => {
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await expect(
        page.getByRole("button", { name: "Start feedback" }),
      ).toBeVisible();
      await writeOnPage(page, "Before the route change");
      await page.evaluate(() => {
        window.history.pushState(null, "", "?step=2");
      });
      await expect(page).toHaveURL(/\?step=2$/);
      await writeOnPage(page, "After the route change");

      await select(page);
      await submit(page, "Across two views");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const recording = readUploadedRecording(
        api.requestsTo("PUT", RECORDING_PATH)[0] ?? { headers: {}, body: null },
      );
      expect(fullSnapshotTimes(recording)).toHaveLength(1);
      expect(readMarker(recording)).toMatchObject({ navigationType: "load" });
      expect(recording.json).toContain("Before the route change");
      expect(recording.json).toContain("After the route change");
    });

    test("takes no snapshot while the tab is hidden", async ({ page }) => {
      await page.clock.install();
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await waitForRecorder(page);

      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => true,
        });
      });
      // Two slices' worth: a visible tab would have taken two snapshots.
      await page.clock.runFor(65_000);
      const visibleAt = await page.evaluate(() => {
        // Back to the prototype's getter.
        Reflect.deleteProperty(document, "hidden");
        return Date.now();
      });
      await page.clock.runFor(2_000);
      await writeOnPage(page, "Back on the tab");

      await select(page);
      await submit(page, "After a background tab");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const recording = readUploadedRecording(
        api.requestsTo("PUT", RECORDING_PATH)[0] ?? { headers: {}, body: null },
      );
      const snapshots = fullSnapshotTimes(recording);
      expect(snapshots).toHaveLength(1);
      expect(snapshots[0]).toBeGreaterThanOrEqual(visibleAt);
      expect(recording.json).toContain("Back on the tab");
    });

    test("drops the slice of a mutation burst and records the next one", async ({
      page,
    }) => {
      await page.clock.install();
      const api = await stubWidgetApi(page);
      await page.goto(embed.path);
      await waitForRecorder(page);

      // Past the recorder's threshold of mutated nodes in one slice.
      await page.evaluate(() => {
        const burst = document.createElement("div");
        burst.className = "e2e-burst";
        for (let i = 0; i < 12_000; i += 1) {
          burst.appendChild(document.createElement("span"));
        }
        document.body.appendChild(burst);
      });
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        document.querySelector(".e2e-burst")?.remove();
      });

      await select(page);
      // Long enough for a Recording to have been compressed, were there one.
      await page.waitForTimeout(500);
      await expect(page.getByText(RECORDING_LINE)).toHaveCount(0);
      await page.getByRole("button", { name: "Cancel" }).click();

      await page.clock.runFor(31_000);
      await writeOnPage(page, "After the burst");

      await select(page);
      await expect(page.getByText(RECORDING_LINE)).toBeVisible();
      await submit(page, "After the burst");

      await expect
        .poll(() => api.requestsTo("PUT", RECORDING_PATH))
        .toHaveLength(1);
      const recording = readUploadedRecording(
        api.requestsTo("PUT", RECORDING_PATH)[0] ?? { headers: {}, body: null },
      );
      expect(recording.json).toContain("After the burst");
      expect(recording.json).not.toContain("e2e-burst");
      // The dropped slice was the page session's first: no marker.
      expect(readMarker(recording)).toBeUndefined();
    });

    for (const { recording, attempts } of [
      { recording: "network-error", attempts: 2 },
      { recording: "refused", attempts: 1 },
    ] as const) {
      test(`sends ${String(attempts)} attempt(s) on ${recording}, silently`, async ({
        page,
      }) => {
        const output: string[] = [];
        page.on("console", (message) => {
          // The dev server's own logs, on the React Embed's page, are not warnings.
          if (!["warning", "error"].includes(message.type())) return;
          // The browser's own network log, which no page script can silence.
          if (message.text().startsWith("Failed to load resource:")) return;
          output.push(message.text());
        });
        page.on("pageerror", (error) => output.push(error.message));
        const api = await stubWidgetApi(page, { recording });
        await page.goto(embed.path);

        await select(page);
        await submit(page, "Upload fails");

        await expect
          .poll(() => api.requestsTo("PUT", RECORDING_PATH).length)
          .toBe(attempts);
        await page.waitForTimeout(500);
        expect(api.requestsTo("PUT", RECORDING_PATH)).toHaveLength(attempts);
        await expect(
          page.locator("[data-specify-widget]").getByRole("alert"),
        ).toHaveCount(0);
        expect(output).toEqual([]);
      });
    }
  });
}

test.describe("Recording upload (opted out)", () => {
  test("declares nothing and sends no Recording", async ({ page }) => {
    await seedReviewerToken(page);
    const api = await stubWidgetApi(page);
    await page.goto("/e2e/script-embed?captureRecording=false");

    await select(page);
    // Long enough for a Recording to have been compressed, were there one.
    await page.waitForTimeout(500);
    await expect(page.getByText(RECORDING_LINE)).toHaveCount(0);
    await submit(page, "No Recording");

    await expect
      .poll(() => api.requestsTo("PUT", /\/screenshot$/))
      .toHaveLength(1);
    expect(api.requestsTo("PUT", RECORDING_PATH)).toHaveLength(0);
    expect(api.createdFeedback()[0]).not.toHaveProperty("recordingFollows");
  });
});

test.describe("Recording line (labels)", () => {
  test("uses the site's own wording", async ({ page }) => {
    await seedReviewerToken(page);
    await stubWidgetApi(page);
    await page.goto("/e2e/script-embed?manual");
    await page.evaluate(
      ([projectId, apiOrigin]) => {
        window.Specify?.init({
          projectId,
          apiOrigin,
          labels: {
            recordingIncluded: (seconds: number) =>
              `Inclut les ${seconds} dernières secondes.`,
          },
        });
      },
      [WIDGET_PROJECT_ID, WIDGET_API_ORIGIN] as const,
    );

    await select(page);

    await expect(
      page.getByText(/^Inclut les \d+ dernières secondes\.$/),
    ).toBeVisible();
    await expect(page.getByText(RECORDING_LINE)).toHaveCount(0);
  });
});
