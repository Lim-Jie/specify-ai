import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SpecifyClient } from "./client.js";
import { stubPage } from "./test-page.js";

const client = new SpecifyClient({
  apiKey: "project_key",
  apiOrigin: "https://api.test/",
});

function stubFetch(response: Response) {
  const fetchDouble = vi.fn<typeof fetch>().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchDouble);
  return fetchDouble;
}

beforeEach(() => {
  stubPage("https://shop.example/cart?page=2");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SpecifyClient.attachRecording", () => {
  it("puts the gzip file, its duration and its format version on the feedback", async () => {
    const fetchDouble = stubFetch(new Response(null, { status: 204 }));
    const recording = new Blob([new Uint8Array([0x1f, 0x8b, 8])], {
      type: "application/gzip",
    });

    await client.attachRecording(
      "feedback_1",
      recording,
      { durationMs: 42_000, formatVersion: 1 },
      "reviewer_token",
    );

    expect(fetchDouble).toHaveBeenCalledOnce();
    const [url, init] = fetchDouble.mock.calls[0]!;
    expect(url).toBe("https://api.test/api/v1/feedback/feedback_1/recording");
    expect(init?.method).toBe("PUT");
    expect(init?.headers).toEqual({
      "X-API-Key": "project_key",
      "X-Reviewer-Token": "reviewer_token",
    });

    const body = init?.body as FormData;
    const file = body.get("recording");
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe("recording.gz");
    expect(new Uint8Array(await (file as File).arrayBuffer())).toEqual(
      new Uint8Array([0x1f, 0x8b, 8]),
    );
    expect(body.get("durationMs")).toBe("42000");
    expect(body.get("formatVersion")).toBe("1");
  });

  it("rejects with the status when the server refuses the Recording", async () => {
    stubFetch(
      Response.json({ error: "Recording already attached" }, { status: 409 }),
    );

    await expect(
      client.attachRecording(
        "feedback_1",
        new Blob([]),
        { durationMs: 1_000, formatVersion: 1 },
        "reviewer_token",
      ),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "Recording already attached",
    });
  });
});

describe("SpecifyClient.createFeedback", () => {
  it("sends the Recording declaration in the data field", async () => {
    const fetchDouble = stubFetch(Response.json({ id: "feedback_1" }));

    await client.createFeedback(
      {
        comment: "Menu closes too early",
        pageUrl: "https://site.test/",
        recordingFollows: true,
      },
      "reviewer_token",
    );

    const body = fetchDouble.mock.calls[0]![1]?.body as FormData;
    expect(JSON.parse(body.get("data") as string)).toMatchObject({
      recordingFollows: true,
    });
  });

  it("sends the suggested changes with the page before and after them", async () => {
    const fetchDouble = stubFetch(Response.json({ id: "feedback_1" }));
    const suggestedChanges = [
      {
        kind: "style" as const,
        selector: "#save",
        label: 'button "Save"',
        property: "color",
        before: "rgb(0, 0, 0)",
        after: "rgb(255, 102, 0)",
      },
    ];

    await client.createFeedback(
      {
        comment: "Make the button orange",
        pageUrl: "https://site.test/",
        suggestedChanges,
      },
      "reviewer_token",
      new Blob(["before"], { type: "image/png" }),
      new Blob(["after"], { type: "image/png" }),
    );

    const body = fetchDouble.mock.calls[0]![1]?.body as FormData;
    expect(JSON.parse(body.get("data") as string)).toMatchObject({
      suggestedChanges,
    });
    await expect((body.get("screenshot") as File).text()).resolves.toBe(
      "before",
    );
    await expect((body.get("screenshotAfter") as File).text()).resolves.toBe(
      "after",
    );
  });

  it("sends no second picture when there is none", async () => {
    const fetchDouble = stubFetch(Response.json({ id: "feedback_1" }));

    await client.createFeedback(
      { comment: "Menu closes too early", pageUrl: "https://site.test/" },
      "reviewer_token",
      new Blob(["before"], { type: "image/png" }),
    );

    const body = fetchDouble.mock.calls[0]![1]?.body as FormData;
    expect(body.has("screenshotAfter")).toBe(false);
  });
});

type XhrAnswer =
  | { status: number; body: unknown; progress?: [number, number][] }
  | "network-error";

// Stands in for XMLHttpRequest, the one way a browser reports upload progress.
function stubXhr(answer: XhrAnswer) {
  const sent: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body: FormData;
  }[] = [];

  class XhrDouble {
    status = 0;
    responseText = "";
    upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
      onprogress: null,
    };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    ontimeout: (() => void) | null = null;
    private request = {
      method: "",
      url: "",
      headers: {} as Record<string, string>,
    };

    open(method: string, url: string) {
      this.request.method = method;
      this.request.url = url;
    }

    setRequestHeader(name: string, value: string) {
      this.request.headers[name] = value;
    }

    send(body: FormData) {
      sent.push({ ...this.request, body });
      queueMicrotask(() => {
        if (answer === "network-error") {
          this.onerror?.();
          return;
        }
        for (const [loaded, total] of answer.progress ?? []) {
          this.upload.onprogress?.({
            lengthComputable: true,
            loaded,
            total,
          } as ProgressEvent);
        }
        this.status = answer.status;
        this.responseText = JSON.stringify(answer.body);
        this.onload?.();
      });
    }
  }

  vi.stubGlobal("XMLHttpRequest", XhrDouble);
  return sent;
}

const RECORDING_ID = "3f0c1a52-7c55-4e4b-9a8e-2b1b6a0c9d11";

function narratedUpload() {
  return {
    recordingId: RECORDING_ID,
    data: {
      pageUrl: "https://site.test/checkout",
      durationMs: 42_000,
      formatVersion: 2,
      languageHint: { languages: ["fr-FR", "en"], documentLang: "fr" },
      audioSegments: [
        {
          contentType: "audio/webm;codecs=opus",
          startedAt: 1_700_000_000_000,
          durationMs: 42_000,
        },
      ],
    },
    events: new Blob([new Uint8Array([0x1f, 0x8b, 8])], {
      type: "application/gzip",
    }),
    audio: [new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" })],
  };
}

describe("SpecifyClient.sendNarratedRecording", () => {
  it("names the site alone where the address of the page has a secret", async () => {
    stubPage("https://shop.example/reset?token=4f1a9c0be27d");
    const sent = stubXhr({ status: 201, body: { id: "feedback_1" } });
    const fetchDouble = stubFetch(
      Response.json({ id: "feedback_2" }, { status: 201 }),
    );

    await expect(
      client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
    ).resolves.toEqual({ outcome: "sent", feedback: { id: "feedback_2" } });

    expect(sent).toHaveLength(0);
    const [url, init] = fetchDouble.mock.calls[0]!;
    expect(url).toBe(
      `https://api.test/api/v1/feedback/narrated-recording?recordingId=${RECORDING_ID}`,
    );
    expect(init).toMatchObject({
      method: "POST",
      referrerPolicy: "strict-origin",
      headers: {
        "X-API-Key": "project_key",
        "X-Reviewer-Token": "reviewer_token",
      },
    });
    expect((init?.body as FormData).getAll("audio")).toHaveLength(1);
  });

  it("tells how it ended there too", async () => {
    stubPage("https://shop.example/reset?token=4f1a9c0be27d");
    const send = () =>
      client.sendNarratedRecording(narratedUpload(), "reviewer_token");

    stubFetch(
      Response.json({ code: "RESOURCE_LIMIT_EXCEEDED" }, { status: 403 }),
    );
    await expect(send()).resolves.toEqual({ outcome: "plan-refused" });

    stubFetch(new Response("Bad gateway", { status: 502 }));
    await expect(send()).resolves.toEqual({ outcome: "failed", status: 502 });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed")));
    await expect(send()).resolves.toEqual({ outcome: "failed", status: 0 });
  });

  it("posts the data, the events and each audio part with the identifier in the query", async () => {
    const sent = stubXhr({ status: 201, body: { id: "feedback_1" } });
    const upload = narratedUpload();
    const secondSegment = new Blob([new Uint8Array([4, 5])], {
      type: "audio/webm",
    });

    await client.sendNarratedRecording(
      { ...upload, audio: [...upload.audio, secondSegment] },
      "reviewer_token",
    );

    expect(sent).toHaveLength(1);
    const { method, url, headers, body } = sent[0]!;
    expect(method).toBe("POST");
    expect(url).toBe(
      `https://api.test/api/v1/feedback/narrated-recording?recordingId=${RECORDING_ID}`,
    );
    expect(headers).toEqual({
      "X-API-Key": "project_key",
      "X-Reviewer-Token": "reviewer_token",
    });

    expect(JSON.parse(body.get("data") as string)).toEqual(upload.data);
    const events = body.get("events") as File;
    expect(new Uint8Array(await events.arrayBuffer())).toEqual(
      new Uint8Array([0x1f, 0x8b, 8]),
    );
    const audio = body.getAll("audio") as File[];
    expect(
      await Promise.all(
        audio.map(async (part) => [
          ...new Uint8Array(await part.arrayBuffer()),
        ]),
      ),
    ).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(audio.map((part) => part.type)).toEqual([
      "audio/webm",
      "audio/webm",
    ]);
  });

  it("reports the share of the body sent so far", async () => {
    stubXhr({
      status: 201,
      body: { id: "feedback_1" },
      progress: [
        [250, 1000],
        [1000, 1000],
      ],
    });
    const onProgress = vi.fn();

    await client.sendNarratedRecording(narratedUpload(), "reviewer_token", {
      onProgress,
    });

    expect(onProgress.mock.calls).toEqual([[0.25], [1]]);
  });

  it.each([201, 200])(
    "answers sent with the Feedback on %i",
    async (status) => {
      stubXhr({ status, body: { id: "feedback_1", comment: "" } });

      await expect(
        client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
      ).resolves.toEqual({
        outcome: "sent",
        feedback: { id: "feedback_1", comment: "" },
      });
    },
  );

  it("tells the resource-limit refusal apart from any other 403", async () => {
    stubXhr({
      status: 403,
      body: {
        error: "Feedback limit reached",
        code: "RESOURCE_LIMIT_EXCEEDED",
      },
    });
    await expect(
      client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
    ).resolves.toEqual({ outcome: "plan-refused" });

    stubXhr({ status: 403, body: { error: "Origin not allowed" } });
    await expect(
      client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
    ).resolves.toEqual({ outcome: "failed", status: 403 });
  });

  it("answers failed on a server error and on a network error", async () => {
    stubXhr({ status: 500, body: { error: "Internal error" } });
    await expect(
      client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
    ).resolves.toEqual({ outcome: "failed", status: 500 });

    stubXhr("network-error");
    await expect(
      client.sendNarratedRecording(narratedUpload(), "reviewer_token"),
    ).resolves.toEqual({ outcome: "failed", status: 0 });
  });
});

describe("SpecifyClient and the address of the page", () => {
  const SECRET = "4f1a9c0be27d";

  it.each([
    [
      "a comment",
      () =>
        client.createFeedback(
          {
            pageUrl: "https://app.example/invite",
            comment: `See ${SECRET}`,
            metadata: { nearbyText: SECRET },
          },
          "tok_1",
        ),
    ],
    [
      "a changed comment",
      () => client.updateFeedback("f", { comment: `See ${SECRET}` }, "tok_1"),
    ],
    ["a reply", () => client.addComment("f", `See ${SECRET}`, "tok_1")],
    [
      "a narrated Recording",
      () => {
        const upload = narratedUpload();
        const data = { ...upload.data, comment: `See ${SECRET}` };
        return client.sendNarratedRecording({ ...upload, data }, "tok_1");
      },
    ],
  ])("hides its secret in %s that repeats it", async (_name, send) => {
    stubPage(`https://app.example/invite?token=${SECRET}`);
    const fetchDouble = stubFetch(Response.json({}));
    await send();
    const body = fetchDouble.mock.calls[0]?.[1]?.body;
    const json = body instanceof FormData ? body.get("data") : body;
    expect(json).toContain("See [redacted]");
    expect(json).not.toContain(SECRET);
  });

  it("tells that the progress of a narrated Recording is unknown", async () => {
    stubPage(`https://app.example/invite?token=${SECRET}`);
    stubFetch(Response.json({ id: "feedback_1" }));
    const onProgress = vi.fn();
    await client.sendNarratedRecording(narratedUpload(), "tok_1", {
      onProgress,
    });
    expect(onProgress.mock.calls).toEqual([[null]]);
  });

  it.each([
    ["the config", () => client.getConfig("tok_1")],
    ["the PIN", () => client.openAccess("K7M2")],
    ["the list", () => client.getFeedback("tok_1")],
  ])("names the site alone in a request for %s", async (_name, request) => {
    const fetchDouble = stubFetch(Response.json({}));
    await request();
    expect(fetchDouble.mock.calls[0]?.[1]?.referrerPolicy).toBe(
      "strict-origin",
    );
  });
});

describe("SpecifyClient.getConfig", () => {
  it("sends the Reviewer token and rejects when it no longer works", async () => {
    const fetchDouble = stubFetch(
      Response.json({ error: "Invalid reviewer token" }, { status: 403 }),
    );

    await expect(client.getConfig("tok_revoked")).rejects.toThrow();

    const [, init] = fetchDouble.mock.calls[0]!;
    expect(init?.headers).toMatchObject({ "X-Reviewer-Token": "tok_revoked" });
  });
});

describe("SpecifyClient.openAccess", () => {
  it("sends the PIN with the Project and answers with the token", async () => {
    const fetchDouble = stubFetch(Response.json({ reviewerToken: "tok_1" }));

    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "opened",
      reviewerToken: "tok_1",
    });

    const [url, init] = fetchDouble.mock.calls[0]!;
    expect(url).toBe("https://api.test/api/v1/widget/access");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "X-API-Key": "project_key" });
    expect(init?.body).toBe('{"pin":"K7M2"}');
  });

  it("tells a wrong PIN apart from a site that takes none", async () => {
    stubFetch(Response.json({ code: "INVALID_PIN" }, { status: 403 }));
    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "refused",
    });

    stubFetch(Response.json({ error: "Origin not allowed" }, { status: 403 }));
    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "unavailable",
    });
  });

  it("passes on how long PINs are paused", async () => {
    stubFetch(Response.json({ retryAfterSeconds: 900 }, { status: 429 }));
    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "paused",
      retryAfterSeconds: 900,
    });
  });

  it("answers failed instead of throwing", async () => {
    stubFetch(new Response("<html>", { status: 502 }));
    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "failed",
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(client.openAccess("K7M2")).resolves.toEqual({
      outcome: "failed",
    });
  });
});

describe("SpecifyClient comments", () => {
  it("reads the comments of a Feedback with the Reviewer token", async () => {
    const comment = {
      id: "comment_1",
      author: "Dana · Team",
      side: "team",
      body: "On it.",
      mine: false,
      createdAt: "2026-12-01T09:00:00.000Z",
    };
    const fetchDouble = stubFetch(Response.json({ comments: [comment] }));

    await expect(
      client.getComments("feedback_1", "reviewer_token"),
    ).resolves.toEqual([comment]);
    const [url, init] = fetchDouble.mock.calls[0]!;
    expect(url).toBe("https://api.test/api/v1/feedback/feedback_1/comments");
    expect(init?.method).toBe("GET");
    expect(init?.headers).toEqual({
      "X-API-Key": "project_key",
      "X-Reviewer-Token": "reviewer_token",
    });
  });

  it("posts a comment as JSON", async () => {
    const fetchDouble = stubFetch(
      Response.json({ id: "comment_2" }, { status: 201 }),
    );

    await client.addComment("feedback_1", "Thanks.", "reviewer_token");

    const [url, init] = fetchDouble.mock.calls[0]!;
    expect(url).toBe("https://api.test/api/v1/feedback/feedback_1/comments");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ body: "Thanks." }));
  });

  it("deletes a comment and rejects when the server refuses", async () => {
    const fetchDouble = stubFetch(new Response(null, { status: 204 }));
    await client.deleteComment("feedback_1", "comment_2", "reviewer_token");
    expect(fetchDouble.mock.calls[0]![0]).toBe(
      "https://api.test/api/v1/feedback/feedback_1/comments/comment_2",
    );

    stubFetch(Response.json({ error: "Comment not found." }, { status: 404 }));
    await expect(
      client.deleteComment("feedback_1", "comment_3", "reviewer_token"),
    ).rejects.toThrow();
  });
});
