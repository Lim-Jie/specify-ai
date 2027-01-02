import type { DiagnosticTrail } from "@workspace/widget-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCommentSender } from "./feedback.js";
import type { CommentSubject } from "./feedback.js";

const TRAIL: DiagnosticTrail = {
  console: [{ level: "error", message: "Checkout failed", timestamp: 1 }],
  network: [],
};

const SUBJECT: CommentSubject = {
  data: { pageUrl: new URL("/checkout", window.location.href).href },
  target: null,
  element: null,
  selection: null,
  said: { originalRequest: "The button does nothing" },
  screenshot: Promise.resolve(null),
  suggestion: null,
};

const CONTENT = {
  title: "Pay does nothing",
  comment: "Pressing Pay leaves the page as it was.",
  requestType: "backend",
} as const;

const fetchDouble = vi.fn((_url: string, _init: RequestInit) =>
  Promise.resolve(
    new Response(JSON.stringify({ id: "fb_1" }), { status: 201 }),
  ),
);

/** The fields of the comment the dashboard received. */
function sentComment() {
  const body = fetchDouble.mock.lastCall?.[1].body;
  const data = body instanceof FormData ? body.get("data") : null;
  if (typeof data !== "string") throw new Error("No comment was sent.");
  return JSON.parse(data) as Record<string, unknown>;
}

function send(
  readDiagnosticTrail?: () => DiagnosticTrail | undefined,
  subject = SUBJECT,
) {
  const save = createCommentSender({
    projectId: "proj_1",
    apiOrigin: "https://hub.test",
    reviewerToken: "token",
    conversationId: () => "conversation_1",
    readDiagnosticTrail,
  });
  return save(subject, CONTENT, "draft-1");
}

beforeEach(() => {
  window.history.replaceState(null, "", "/checkout#pay");
  vi.stubGlobal("fetch", fetchDouble);
});

afterEach(() => {
  fetchDouble.mockClear();
  vi.unstubAllGlobals();
});

describe("createCommentSender", () => {
  it("sends the page's console and network, as a typed comment does", async () => {
    await expect(send(() => TRAIL)).resolves.toBe("fb_1");

    expect(sentComment()).toMatchObject({
      comment: "Pay does nothing\n\nPressing Pay leaves the page as it was.",
      voiceConversationId: "conversation_1",
      metadata: { draftId: "draft-1" },
      diagnosticTrail: TRAIL,
    });
  });

  it("hides the secret of the page's address in all that the comment holds", async () => {
    const secret = "4f1a9c0be27d";
    window.history.replaceState(null, "", `/invite?token=${secret}`);
    const suggestion = {
      changes: [{ selector: `[data-code="${secret}"]` }],
      madeOn: [],
    } as unknown as CommentSubject["suggestion"];

    await send(undefined, {
      ...SUBJECT,
      said: { originalRequest: `Hide ${secret}`, currentState: secret },
      suggestion,
    });

    expect(JSON.stringify(sentComment())).not.toContain(secret);
    expect(sentComment()).toMatchObject({
      originalRequest: "Hide [redacted]",
      currentState: "[redacted]",
      suggestedChanges: [{ selector: '[data-code="[redacted]"]' }],
    });
  });

  it("leaves them out when the User has another page open", async () => {
    window.history.replaceState(null, "", "/pricing");

    await send(() => TRAIL);

    expect(sentComment()).not.toHaveProperty("diagnosticTrail");
  });

  it("sends the comment without them where the site turned them off", async () => {
    await send(() => undefined);

    expect(sentComment()).not.toHaveProperty("diagnosticTrail");
  });

  it("sends the comment without them from an older specify-ai", async () => {
    await send();

    expect(sentComment()).not.toHaveProperty("diagnosticTrail");
  });
});
