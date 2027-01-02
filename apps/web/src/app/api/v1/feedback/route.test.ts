/**
 * Characterization tests: they pin what an installed widget observes today
 * (status, JSON body, headers) on `POST` and `GET /api/v1/feedback`, so the
 * step 5 move to services behind the route boundary can be proven
 * byte-compatible. They assert on responses only, never on how the handler
 * reaches them.
 *
 * A test here that has to change is a broken contract, not a test to update:
 * widgets already installed on customer sites cannot be forced to update.
 */

import { PLAN_LIMITS, SubscriptionPlanName } from "@/app/_domains/subscription";
import {
  oversizedBodies,
  streamOf,
} from "@/server/http/oversized-body-test-doubles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALLOWED_ORIGIN,
  blockRateLimit,
  blockRateLimitFor,
  createAssetDouble,
  deleteObjectsDouble,
  feedbackFormData,
  getSignedAssetUrlDouble,
  inngestSendDouble,
  PROJECT_ID,
  putObjectDouble,
  resetWidgetApiDoubles,
  REVIEWER_ID,
  REVIEWER_NAME,
  screenshotFile,
  SCREENSHOT_ASSET_ID,
  SIGNED_ASSET_URL,
  STORAGE_BUCKET,
  validFeedbackPayload,
  widgetApiPrisma,
  widgetRequest,
} from "./_helpers/widget-api-test-doubles";
import nextConfig from "../../../../../next.config.mjs";

const FREE_PLAN_FEEDBACK_LIMIT =
  PLAN_LIMITS[SubscriptionPlanName.Free].feedbacks;

vi.mock("@workspace/db", async () => {
  const { widgetApiPrisma } =
    await import("./_helpers/widget-api-test-doubles");
  return { prisma: widgetApiPrisma };
});

vi.mock("@better-upload/server/clients", () => ({ cloudflare: () => ({}) }));

vi.mock("@/server/storage/create-asset", async () => {
  const { createAssetDouble } =
    await import("./_helpers/widget-api-test-doubles");
  return { createAsset: createAssetDouble };
});

vi.mock("@/server/storage/get-signed-asset-url", async () => {
  const { getSignedAssetUrlDouble } =
    await import("./_helpers/widget-api-test-doubles");
  return { getSignedAssetUrl: getSignedAssetUrlDouble };
});

vi.mock("@/server/inngest", async () => {
  const { inngestSendDouble } =
    await import("./_helpers/widget-api-test-doubles");
  return { inngest: { send: inngestSendDouble } };
});

vi.mock("@better-upload/server/helpers", async () => {
  const { deleteObjectsDouble, putObjectDouble } =
    await import("./_helpers/widget-api-test-doubles");
  return { putObject: putObjectDouble, deleteObjects: deleteObjectsDouble };
});

const { GET, POST } = await import("./route");

const ROUTE_URL = "https://app.test/api/v1/feedback";

const CREATED_AT = new Date("2026-01-02T03:04:05.000Z");

const createdFeedbackRow = {
  id: "feedback_1",
  status: "new",
  comment: validFeedbackPayload.comment,
  pageUrl: validFeedbackPayload.pageUrl,
  clickX: 12,
  clickY: 34,
  selector: "#submit",
  metadata: null,
  reviewer: { id: REVIEWER_ID, name: REVIEWER_NAME },
  screenshot: null,
  currentState: null,
  suggestedChanges: null,
  screenshotAfter: null,
  createdAt: CREATED_AT,
};

const listedFeedbackRow = {
  ...createdFeedbackRow,
  ticketNumber: 4,
  project: { ticketPrefix: "ACM" },
  screenshot: { key: "shot.png", provider: "r2", bucket: STORAGE_BUCKET },
};

function submitRequest(body: BodyInit, overrides = {}) {
  return widgetRequest(ROUTE_URL, { method: "POST", body, ...overrides });
}

/** A console entry whose message brings the Trail to roughly `bytes`. */
function heavyConsoleEntry(bytes: number) {
  return { level: "log", message: "x".repeat(bytes), timestamp: 1 };
}

beforeEach(() => {
  resetWidgetApiDoubles();
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
  vi.stubEnv("STORAGE_BUCKET_NAME", STORAGE_BUCKET);
  widgetApiPrisma.feedback.create.mockResolvedValue(createdFeedbackRow);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/v1/feedback", () => {
  it("refuses an unknown project identifier", async () => {
    widgetApiPrisma.project.findFirst.mockResolvedValue(null);

    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("refuses a request with no project identifier at all", async () => {
    const response = await POST(
      submitRequest(feedbackFormData(), { apiKey: null }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("refuses an origin outside the project's registered domain", async () => {
    const response = await POST(
      submitRequest(feedbackFormData(), { origin: "https://evil.test" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Origin not allowed",
    });
  });

  it("refuses an invalid reviewer token", async () => {
    widgetApiPrisma.reviewer.findFirst.mockResolvedValue(null);

    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid reviewer token",
    });
  });

  it("refuses a rate limited submitter", async () => {
    blockRateLimit();

    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({
      error: "Rate limit exceeded. Try again later.",
    });
  });

  it("refuses a submit that would cross the plan's feedback limit", async () => {
    widgetApiPrisma.feedback.count.mockResolvedValue(FREE_PLAN_FEEDBACK_LIMIT);

    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Feedback limit reached for this organization's plan.",
      code: "RESOURCE_LIMIT_EXCEEDED",
      current: FREE_PLAN_FEEDBACK_LIMIT,
      limit: FREE_PLAN_FEEDBACK_LIMIT,
    });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("accepts a submit that leaves the plan one feedback under its limit", async () => {
    widgetApiPrisma.feedback.count.mockResolvedValue(
      FREE_PLAN_FEEDBACK_LIMIT - 1,
    );

    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(201);
  });

  it("rejects a body that is not readable as form data", async () => {
    const response = await POST(
      submitRequest("not-a-multipart-body", {
        headers: { "content-type": "multipart/form-data; boundary=broken" },
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid form data",
    });
  });

  it("rejects a form with no data field", async () => {
    const response = await POST(
      submitRequest(feedbackFormData({ data: null })),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Missing data field",
    });
  });

  it("rejects a data field that is not JSON", async () => {
    const response = await POST(
      submitRequest(feedbackFormData({ rawData: "{" })),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid JSON in data field",
    });
  });

  it("rejects a payload that does not match the schema", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({ data: { comment: "", pageUrl: "not-a-url" } }),
      ),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Validation failed",
      details: {
        formErrors: [],
        fieldErrors: {
          comment: [expect.any(String)],
          pageUrl: [expect.any(String)],
        },
      },
    });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("still refuses an empty comment", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({ data: { ...validFeedbackPayload, comment: "  " } }),
      ),
    );

    expect(response.status).toBe(422);
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("refuses a viewport wider than the database can hold", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, viewportWidth: 2 ** 31 },
        }),
      ),
    );

    expect(response.status).toBe(422);
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("rejects a page Feedback submitted without a page URL", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({ data: { comment: validFeedbackPayload.comment } }),
      ),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Validation failed",
      details: {
        formErrors: [],
        fieldErrors: { pageUrl: [expect.any(String)] },
      },
    });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("rejects a screenshot whose type is not an allowed image", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({ screenshot: screenshotFile("application/pdf") }),
      ),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid screenshot type. Allowed: PNG, JPEG, WebP",
    });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("rejects a screenshot above the 5MB limit", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          screenshot: screenshotFile("image/png", 5 * 1024 * 1024 + 1),
        }),
      ),
    );

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({
      error: "Screenshot exceeds 5MB limit",
    });
  });

  it("creates the feedback and answers with its public shape", async () => {
    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      id: "feedback_1",
      status: "new",
      comment: validFeedbackPayload.comment,
      pageUrl: validFeedbackPayload.pageUrl,
      clickX: 12,
      clickY: 34,
      selector: "#submit",
      screenshotUrl: null,
      currentState: null,
      suggestedChanges: null,
      screenshotAfterUrl: null,
      metadata: null,
      reviewer: { id: REVIEWER_ID, name: REVIEWER_NAME },
      createdAt: CREATED_AT.toISOString(),
    });
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
          comment: validFeedbackPayload.comment,
          pageUrl: validFeedbackPayload.pageUrl,
          screenshotId: undefined,
        }),
      }),
    );
  });

  it("stores Custom metadata and leaves it out of the answer", async () => {
    widgetApiPrisma.feedback.create.mockResolvedValue({
      ...createdFeedbackRow,
      customMetadata: { userId: "user_42", plan: "pro" },
    });

    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: {
            ...validFeedbackPayload,
            customMetadata: { userId: "user_42", plan: "pro" },
          },
        }),
      ),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.not.toHaveProperty("customMetadata");
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customMetadata: { userId: "user_42", plan: "pro" },
        }),
      }),
    );
  });

  // An outdated widget or a hand-written client cannot be forced to respect the
  // limits, so its Feedback is stored normalised rather than lost.
  it("stores over-limit Custom metadata normalised", async () => {
    const keys = Array.from({ length: 55 }, (_, i) => [`key${i}`, i]);

    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: {
            ...validFeedbackPayload,
            customMetadata: {
              note: "x".repeat(600),
              nested: { a: 1 },
              ...Object.fromEntries(keys),
            },
          },
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customMetadata: {
            note: "x".repeat(500),
            ...Object.fromEntries(keys.slice(0, 49)),
          },
        }),
      }),
    );
  });

  it("stores no Custom metadata when no pair survives", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, customMetadata: { nested: [1] } },
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ customMetadata: undefined }),
      }),
    );
  });

  it.each([
    ["a string", "user_42"],
    ["a number", 42],
    ["an array", [["userId", "user_42"]]],
  ])("rejects Custom metadata that is %s", async (_, customMetadata) => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, customMetadata },
        }),
      ),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Validation failed",
      details: {
        formErrors: [],
        fieldErrors: { customMetadata: [expect.any(String)] },
      },
    });
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  describe("Diagnostic Trail", () => {
    function submitWithTrail(diagnosticTrail: unknown) {
      return POST(
        submitRequest(
          feedbackFormData({
            data: { ...validFeedbackPayload, diagnosticTrail },
          }),
        ),
      );
    }

    function storedTrail() {
      const [args] = widgetApiPrisma.feedback.create.mock.calls[0] as [
        { data: { diagnosticTrail: unknown } },
      ];
      return args.data.diagnosticTrail;
    }

    it("still accepts the Trail of a Widget already installed", async () => {
      const trail = {
        console: [{ level: "error", message: "Boom", timestamp: 1 }],
        network: [
          {
            method: "GET",
            url: "https://client.test/api",
            status: 500,
            duration: 12,
            timestamp: 2,
          },
        ],
      };

      const response = await submitWithTrail(trail);

      expect(response.status).toBe(201);
      expect(storedTrail()).toEqual(trail);
    });

    it("stores a console count and the entries left out per stream", async () => {
      const trail = {
        console: [{ level: "warn", message: "Retry", timestamp: 1, count: 7 }],
        network: [],
        leftOut: { console: 12, network: 3 },
      };

      const response = await submitWithTrail(trail);

      expect(response.status).toBe(201);
      expect(storedTrail()).toEqual(trail);
    });

    it("accepts more than 200 entries per stream under the byte cap", async () => {
      const entries = Array.from({ length: 1_000 }, (_, index) => ({
        level: "log",
        message: `Tick ${index}`,
        timestamp: index,
      }));

      const response = await submitWithTrail({ console: entries, network: [] });

      expect(response.status).toBe(201);
    });

    it("refuses a Trail above the byte cap", async () => {
      const response = await submitWithTrail({
        console: [heavyConsoleEntry(800 * 1024)],
        network: [],
      });

      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toMatchObject({
        details: { fieldErrors: { diagnosticTrail: [expect.any(String)] } },
      });
      expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
    });

    it.each([
      ["a count below one", { count: 0 }],
      ["a count that is not whole", { count: 1.5 }],
    ])("refuses a console entry with %s", async (_case, override) => {
      const response = await submitWithTrail({
        console: [{ level: "log", message: "Hi", timestamp: 1, ...override }],
        network: [],
      });

      expect(response.status).toBe(422);
    });

    it("refuses a negative left-out count", async () => {
      const response = await submitWithTrail({
        console: [],
        network: [],
        leftOut: { console: -1, network: 0 },
      });

      expect(response.status).toBe(422);
    });
  });

  it("announces the created feedback to the integrations", async () => {
    const response = await POST(submitRequest(feedbackFormData()));

    expect(response.status).toBe(201);
    expect(inngestSendDouble).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1" },
      id: "feedback-created-feedback_1",
    });
  });

  it("tells the integrations a Recording follows when the widget declares one", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, recordingFollows: true },
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(inngestSendDouble).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1", recordingFollows: true },
      id: "feedback-created-feedback_1",
    });
  });

  it("announces the feedback as before when the widget declares no Recording", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, recordingFollows: false },
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(inngestSendDouble).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1" },
      id: "feedback-created-feedback_1",
    });
  });

  it("stores nothing of the Recording declaration on the feedback", async () => {
    await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, recordingFollows: true },
        }),
      ),
    );

    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ recordingFollows: true }),
      }),
    );
  });

  it("tells the integrations a Screenshot follows when the widget declares one", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, screenshotFollows: true },
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(inngestSendDouble).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1", screenshotFollows: true },
      id: "feedback-created-feedback_1",
    });
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ screenshotFollows: true }),
      }),
    );
  });

  it("tells nothing of a declared Screenshot that came with the feedback", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, screenshotFollows: true },
          screenshot: screenshotFile(),
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(inngestSendDouble).toHaveBeenCalledWith({
      name: "feedback/created",
      data: { feedbackId: "feedback_1" },
      id: "feedback-created-feedback_1",
    });
  });

  it("stores an allowed screenshot and answers with its signed url", async () => {
    widgetApiPrisma.feedback.create.mockResolvedValue(listedFeedbackRow);

    const response = await POST(
      submitRequest(feedbackFormData({ screenshot: screenshotFile() })),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      screenshotUrl: SIGNED_ASSET_URL,
    });
    expect(putObjectDouble).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        bucket: STORAGE_BUCKET,
        contentType: "image/png",
      }),
    );
    expect(createAssetDouble).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "screenshot.png",
        mimeType: "image/png",
        size: 8n,
      }),
    );
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ screenshotId: SCREENSHOT_ASSET_ID }),
      }),
    );
  });

  it("still accepts the feedback when the screenshot upload fails", async () => {
    putObjectDouble.mockRejectedValue(new Error("storage is down"));

    const response = await POST(
      submitRequest(feedbackFormData({ screenshot: screenshotFile() })),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      id: "feedback_1",
      screenshotUrl: null,
    });
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ screenshotId: undefined }),
      }),
    );
  });

  it("keeps no screenshot of a feedback that could not be saved", async () => {
    vi.stubEnv("STORAGE_PROVIDER", "r2");
    widgetApiPrisma.feedback.create.mockRejectedValue(new Error("refused"));
    widgetApiPrisma.asset.findMany.mockResolvedValue([
      { id: SCREENSHOT_ASSET_ID, key: "shot.png" },
    ]);

    await expect(
      POST(submitRequest(feedbackFormData({ screenshot: screenshotFile() }))),
    ).rejects.toThrow("refused");

    expect(deleteObjectsDouble).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ objects: [{ key: "shot.png" }] }),
    );
    expect(widgetApiPrisma.asset.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [SCREENSHOT_ASSET_ID] } },
    });
  });

  it("reports why the feedback was not saved when its screenshot cannot be removed", async () => {
    widgetApiPrisma.feedback.create.mockRejectedValue(new Error("refused"));
    widgetApiPrisma.asset.findMany.mockRejectedValue(new Error("also down"));

    await expect(
      POST(submitRequest(feedbackFormData({ screenshot: screenshotFile() }))),
    ).rejects.toThrow("refused");
  });

  describe("with suggested changes", () => {
    const suggestedChanges = [
      {
        kind: "style",
        selector: "#submit",
        label: 'button "Submit"',
        property: "color",
        before: "rgb(0, 0, 0)",
        after: "rgb(255, 102, 0)",
      },
    ];
    const data = { ...validFeedbackPayload, suggestedChanges };

    function storedData() {
      return (
        widgetApiPrisma.feedback.create.mock.calls[0]?.[0] as {
          data: Record<string, unknown>;
        }
      ).data;
    }

    it("stores them with the page before and after", async () => {
      createAssetDouble.mockImplementation(
        async ({ filename }: { filename: string }) => ({
          id: `asset:${filename}`,
        }),
      );

      const response = await POST(
        submitRequest(
          feedbackFormData({
            data,
            screenshot: screenshotFile(),
            screenshotAfter: screenshotFile("image/webp"),
          }),
        ),
      );

      expect(response.status).toBe(201);
      expect(storedData()).toMatchObject({
        suggestedChanges,
        screenshotId: "asset:screenshot.png",
        screenshotAfterId: "asset:screenshot-after.webp",
      });
    });

    it("stores them without a second picture", async () => {
      const response = await POST(submitRequest(feedbackFormData({ data })));

      expect(response.status).toBe(201);
      expect(storedData()).toMatchObject({ suggestedChanges });
      expect(storedData().screenshotAfterId).toBeUndefined();
    });

    it.each([
      [
        "a type the server does not store",
        () => screenshotFile("image/gif"),
        400,
        "Invalid screenshot type. Allowed: PNG, JPEG, WebP",
      ],
      [
        "a file over 5MB",
        () => screenshotFile("image/png", 5 * 1024 * 1024 + 1),
        413,
        "Screenshot exceeds 5MB limit",
      ],
    ])(
      "refuses a second picture that is %s, and stores neither",
      async (_, file, status, error) => {
        const response = await POST(
          submitRequest(
            feedbackFormData({
              data,
              screenshot: screenshotFile(),
              screenshotAfter: file(),
            }),
          ),
        );

        expect(response.status).toBe(status);
        await expect(response.json()).resolves.toEqual({ error });
        expect(putObjectDouble).not.toHaveBeenCalled();
        expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
      },
    );

    it("keeps the first picture when the second cannot be stored", async () => {
      createAssetDouble.mockImplementation(
        async ({ filename }: { filename: string }) => {
          if (filename.startsWith("screenshot-after")) {
            throw new Error("storage is down");
          }
          return { id: SCREENSHOT_ASSET_ID };
        },
      );

      const response = await POST(
        submitRequest(
          feedbackFormData({
            data,
            screenshot: screenshotFile(),
            screenshotAfter: screenshotFile(),
          }),
        ),
      );

      expect(response.status).toBe(201);
      expect(storedData().screenshotId).toBe(SCREENSHOT_ASSET_ID);
      expect(storedData().screenshotAfterId).toBeUndefined();
    });

    it("ignores a second picture that comes with no change", async () => {
      const response = await POST(
        submitRequest(
          feedbackFormData({
            data: { ...validFeedbackPayload, suggestedChanges: [] },
            screenshotAfter: screenshotFile(),
          }),
        ),
      );

      expect(response.status).toBe(201);
      expect(putObjectDouble).not.toHaveBeenCalled();
      expect(storedData().suggestedChanges).toBeUndefined();
    });

    it.each([
      ["of an unknown kind", [{ ...suggestedChanges[0], kind: "script" }]],
      ["past 40", Array.from({ length: 41 }, () => suggestedChanges[0])],
    ])("refuses changes %s", async (_, refused) => {
      const response = await POST(
        submitRequest(
          feedbackFormData({
            data: { ...validFeedbackPayload, suggestedChanges: refused },
          }),
        ),
      );

      expect(response.status).toBe(422);
      expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
    });
  });

  it("accepts a localhost origin so the widget can be tested before deploy", async () => {
    const response = await POST(
      submitRequest(feedbackFormData(), { origin: "http://localhost:3000" }),
    );

    expect(response.status).toBe(201);
  });
});

describe("GET /api/v1/feedback", () => {
  it("refuses an unknown project identifier", async () => {
    widgetApiPrisma.project.findFirst.mockResolvedValue(null);

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(widgetApiPrisma.feedback.findMany).not.toHaveBeenCalled();
  });

  it("refuses an origin outside the project's registered domain", async () => {
    const response = await GET(
      widgetRequest(ROUTE_URL, { origin: "https://acme.com.evil.test" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Origin not allowed",
    });
  });

  it("refuses a request with no origin and no referer", async () => {
    const response = await GET(widgetRequest(ROUTE_URL, { origin: null }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Origin not allowed",
    });
  });

  it("refuses an invalid reviewer token", async () => {
    widgetApiPrisma.reviewer.findFirst.mockResolvedValue(null);

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid reviewer token",
    });
  });

  it("refuses a rate limited reader", async () => {
    blockRateLimit();

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({
      error: "Rate limit exceeded. Try again later.",
    });
  });

  it("keeps listing for a Reviewer when the project's other readers used up theirs", async () => {
    blockRateLimitFor(PROJECT_ID);

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(200);
  });

  it("refuses a Reviewer who used up their own reads", async () => {
    blockRateLimitFor(REVIEWER_ID);

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(429);
  });

  it("answers an empty project with an empty list", async () => {
    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ feedback: [] });
  });

  it("lists the project's feedback with its signed screenshot url", async () => {
    widgetApiPrisma.feedback.findMany.mockResolvedValue([listedFeedbackRow]);

    const response = await GET(widgetRequest(ROUTE_URL));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      feedback: [
        {
          id: "feedback_1",
          ticketId: "ACM-4",
          status: "new",
          comment: validFeedbackPayload.comment,
          pageUrl: validFeedbackPayload.pageUrl,
          clickX: 12,
          clickY: 34,
          selector: "#submit",
          screenshotUrl: SIGNED_ASSET_URL,
          currentState: null,
          suggestedChanges: null,
          screenshotAfterUrl: null,
          metadata: null,
          reviewer: { id: REVIEWER_ID, name: REVIEWER_NAME },
          createdAt: CREATED_AT.toISOString(),
          narratedRecording: null,
        },
      ],
    });
    expect(getSignedAssetUrlDouble).toHaveBeenCalledWith({
      key: "shot.png",
      provider: "r2",
      bucket: STORAGE_BUCKET,
    });
  });

  it("gives how it is now, the suggested changes and the page with them", async () => {
    const suggestedChanges = [
      {
        kind: "text",
        selector: "#submit",
        label: 'button "Submit"',
        property: null,
        before: "Submit",
        after: "Send",
      },
    ];
    const screenshotAfter = {
      key: "after.png",
      provider: "r2",
      bucket: STORAGE_BUCKET,
    };
    widgetApiPrisma.feedback.findMany.mockResolvedValue([
      {
        ...listedFeedbackRow,
        currentState: "The button says Submit.",
        suggestedChanges,
        screenshotAfter,
      },
    ]);
    getSignedAssetUrlDouble.mockImplementation(
      async ({ key }: { key: string }) => `${SIGNED_ASSET_URL}/${key}`,
    );

    const response = await GET(widgetRequest(ROUTE_URL));

    await expect(response.json()).resolves.toMatchObject({
      feedback: [
        {
          screenshotUrl: `${SIGNED_ASSET_URL}/shot.png`,
          currentState: "The button says Submit.",
          suggestedChanges,
          screenshotAfterUrl: `${SIGNED_ASSET_URL}/after.png`,
        },
      ],
    });
  });

  it("gives a Feedback about a narrated Recording its duration, and no other Feedback one", async () => {
    widgetApiPrisma.feedback.findMany.mockResolvedValue([
      {
        ...listedFeedbackRow,
        id: "feedback_narrated",
        comment: "",
        clickX: null,
        clickY: null,
        selector: null,
        screenshot: null,
        recordingForm: "narrated",
        recordingDurationMs: 102_400,
      },
      {
        ...listedFeedbackRow,
        recordingForm: "automatic",
        recordingDurationMs: 12_000,
      },
    ]);

    const response = await GET(widgetRequest(ROUTE_URL));

    const body = (await response.json()) as {
      feedback: { id: string; narratedRecording: unknown }[];
    };
    expect(
      body.feedback.map(({ id, narratedRecording }) => ({
        id,
        narratedRecording,
      })),
    ).toEqual([
      { id: "feedback_narrated", narratedRecording: { durationMs: 102_400 } },
      { id: "feedback_1", narratedRecording: null },
    ]);
  });

  it("never returns Custom metadata to a Reviewer", async () => {
    widgetApiPrisma.feedback.findMany.mockResolvedValue([
      { ...listedFeedbackRow, customMetadata: { userId: "user_42" } },
    ]);

    const response = await GET(widgetRequest(ROUTE_URL));

    const body = (await response.json()) as { feedback: object[] };
    expect(body.feedback[0]).not.toHaveProperty("customMetadata");
    expect(widgetApiPrisma.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        omit: expect.objectContaining({ customMetadata: true }),
      }),
    );
  });

  it("never selects the transcript of a narrated Recording", async () => {
    await GET(widgetRequest(ROUTE_URL));

    const [args] = widgetApiPrisma.feedback.findMany.mock.calls[0] as [
      { include?: Record<string, unknown>; select?: unknown },
    ];
    expect(args.select).toBeUndefined();
    expect(args.include).not.toHaveProperty("transcript");
  });

  it("narrows the list to one page when a url is given", async () => {
    await GET(widgetRequest(`${ROUTE_URL}?url=${ALLOWED_ORIGIN}/checkout`));

    expect(widgetApiPrisma.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: PROJECT_ID,
          pageUrl: `${ALLOWED_ORIGIN}/checkout`,
        },
      }),
    );
  });

  // A Widget from before it hid them sends its page's address whole.
  it("gives an older Widget the pins of a page whose address holds a secret", async () => {
    const page = `${ALLOWED_ORIGIN}/invite?token=invite-secret-1`;
    const hidden = `${ALLOWED_ORIGIN}/invite?token=%5Bredacted%5D`;
    storeFeedbackOn({
      saved_hidden: hidden,
      saved_whole: page,
      other_page: `${ALLOWED_ORIGIN}/invite/sent?token=%5Bredacted%5D`,
      no_secret: `${ALLOWED_ORIGIN}/invite`,
      video: null,
    });

    for (const url of [page, hidden]) {
      await expect(listIdsOn(url)).resolves.toEqual([
        "saved_hidden",
        "saved_whole",
      ]);
    }
  });

  it("keeps two pages with a secret apart when a harmless parameter differs", async () => {
    const page = (step: number, token: string) =>
      `${ALLOWED_ORIGIN}/invite?step=${step}&token=${token}`;
    storeFeedbackOn({
      step_1: page(1, "%5Bredacted%5D"),
      step_2: page(2, "%5Bredacted%5D"),
    });

    await expect(listIdsOn(page(1, "invite-secret-1"))).resolves.toEqual([
      "step_1",
    ]);
    await expect(listIdsOn(page(2, "invite-secret-1"))).resolves.toEqual([
      "step_2",
    ]);
  });
});

/** Stores one Feedback for each page, and answers a read as Postgres would. */
function storeFeedbackOn(pages: Record<string, string | null>) {
  widgetApiPrisma.feedback.findMany.mockImplementation(
    async ({
      where,
    }: {
      where: { pageUrl?: string | { startsWith: string } };
    }) =>
      Object.entries(pages)
        .filter(([, pageUrl]) =>
          typeof where.pageUrl === "object"
            ? pageUrl?.startsWith(where.pageUrl.startsWith)
            : pageUrl === where.pageUrl,
        )
        .map(([id, pageUrl]) => ({ ...listedFeedbackRow, id, pageUrl })),
  );
}

async function listIdsOn(pageUrl: string) {
  const response = await GET(
    widgetRequest(`${ROUTE_URL}?url=${encodeURIComponent(pageUrl)}`),
  );
  const { feedback } = (await response.json()) as {
    feedback: { id: string }[];
  };
  return feedback.map(({ id }) => id);
}

describe("POST /api/v1/feedback from the voice assistant", () => {
  const voicePayload = {
    ...validFeedbackPayload,
    requestType: "both",
    originalRequest: "it does nothing when I click",
    currentState: "The button shows no message when it is pressed.",
    voiceConversationId: "conversation_1",
  };
  const submit = (data: unknown) =>
    POST(submitRequest(feedbackFormData({ data })));

  it("stores the request type, the spoken words, how it is now and the conversation", async () => {
    widgetApiPrisma.voiceConversation.findFirst.mockResolvedValue({
      id: "conversation_1",
    });

    expect((await submit(voicePayload)).status).toBe(201);
    expect(widgetApiPrisma.voiceConversation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "conversation_1",
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
        },
      }),
    );
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestType: "both",
          originalRequest: "it does nothing when I click",
          currentState: "The button shows no message when it is pressed.",
          voiceConversationId: "conversation_1",
        }),
      }),
    );
  });

  it("drops a conversation that is not this Reviewer's, and keeps the comment", async () => {
    expect((await submit(voicePayload)).status).toBe(201);
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ voiceConversationId: undefined }),
      }),
    );
  });

  it("answers a draft that is saved already with its comment, and stores nothing", async () => {
    const data = { ...voicePayload, metadata: { draftId: "draft-1" } };
    const send = () =>
      POST(
        submitRequest(feedbackFormData({ data, screenshot: screenshotFile() })),
      );
    widgetApiPrisma.feedback.findFirst.mockResolvedValue(null);
    expect((await send()).status).toBe(201);

    const { id } = createdFeedbackRow;
    widgetApiPrisma.feedback.findFirst.mockResolvedValue({ id });
    const second = await send();

    expect(second.status).toBe(200);
    await expect(second.json()).resolves.toEqual({ id });
    expect(widgetApiPrisma.feedback.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: PROJECT_ID,
          reviewerId: REVIEWER_ID,
          voiceConversationId: "conversation_1",
          metadata: { path: ["draftId"], equals: "draft-1" },
        },
      }),
    );
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledOnce();
    expect(putObjectDouble).toHaveBeenCalledOnce();
    expect(inngestSendDouble).toHaveBeenCalledOnce();
  });

  it("answers with how it is now, the suggested changes and the page with them", async () => {
    const suggestedChanges = [
      {
        kind: "hide",
        selector: "#submit",
        label: 'button "Submit"',
        property: null,
        before: "shown",
        after: "hidden",
      },
    ];
    widgetApiPrisma.feedback.create.mockResolvedValue({
      ...createdFeedbackRow,
      currentState: voicePayload.currentState,
      suggestedChanges,
      screenshotAfter: {
        key: "after.png",
        provider: "r2",
        bucket: STORAGE_BUCKET,
      },
    });

    const response = await submit({ ...voicePayload, suggestedChanges });

    await expect(response.json()).resolves.toMatchObject({
      currentState: voicePayload.currentState,
      suggestedChanges,
      screenshotUrl: null,
      screenshotAfterUrl: SIGNED_ASSET_URL,
    });
  });

  it.each([
    ["surrounding space", "  Three links.  ", "Three links."],
    ["nothing but space", "   ", undefined],
  ])("trims how it is now with %s", async (_, currentState, stored) => {
    expect((await submit({ ...voicePayload, currentState })).status).toBe(201);
    expect(widgetApiPrisma.feedback.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currentState: stored }),
      }),
    );
  });

  it("refuses more than 1,000 characters on how it is now", async () => {
    const currentState = "x".repeat(1001);
    expect((await submit({ ...voicePayload, currentState })).status).toBe(422);
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("refuses an unknown request type", async () => {
    const response = await submit({ ...voicePayload, requestType: "design" });
    expect(response.status).toBe(422);
  });
});

describe("the size of POST /api/v1/feedback", () => {
  const MiB = 1024 * 1024;

  it.each(oversizedBodies(14 * MiB + 64 * 1024))(
    "refuses a body above two Screenshots and their data that %s",
    async (_case, oversized) => {
      const { body, headers } = oversized();

      const response = await POST(submitRequest(body, { headers }));

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
      });
      expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
      expect(putObjectDouble).not.toHaveBeenCalled();
    },
  );

  // Next.js hands over no more than this of a body.
  it("still sees that a body is too large once Next.js has cut it", async () => {
    const kept = nextConfig.experimental?.proxyClientMaxBodySize;

    const response = await POST(submitRequest(streamOf(Number(kept))));

    expect(response.status).toBe(413);
  });

  it("refuses data above 4 MiB, whatever its files weigh", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: { ...validFeedbackPayload, comment: "x".repeat(4 * MiB) },
        }),
      ),
    );

    expect(response.status).toBe(413);
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("takes two full Screenshots beside data at every one of its ceilings", async () => {
    const response = await POST(
      submitRequest(
        feedbackFormData({
          data: {
            ...validFeedbackPayload,
            metadata: { note: "x".repeat(63 * 1024) },
            diagnosticTrail: {
              console: [heavyConsoleEntry(767 * 1024)],
              network: [],
            },
            suggestedChanges: Array(40).fill({
              kind: "add",
              selector: "#promo",
              label: "Promo",
              property: null,
              before: "x".repeat(32_000),
              after: "x".repeat(32_000),
            }),
          },
          screenshot: screenshotFile("image/png", 5 * MiB),
          screenshotAfter: screenshotFile("image/png", 5 * MiB),
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(putObjectDouble).toHaveBeenCalledTimes(2);
  });
});

describe("what POST /api/v1/feedback stores of the data", () => {
  function storedData() {
    const [args] = widgetApiPrisma.feedback.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    return args.data;
  }

  function submit(data: Record<string, unknown>) {
    return POST(
      submitRequest(
        feedbackFormData({ data: { ...validFeedbackPayload, ...data } }),
      ),
    );
  }

  it("keeps metadata of up to 64 KiB", async () => {
    const metadata = { note: "x".repeat(64 * 1024 - 11) };

    expect((await submit({ metadata })).status).toBe(201);
    expect(storedData().metadata).toEqual(metadata);
  });

  it("keeps metadata of 100 levels", async () => {
    let metadata: Record<string, unknown> = {};
    for (let level = 1; level < 100; level += 1) metadata = { metadata };

    expect((await submit({ metadata })).status).toBe(201);
    expect(storedData().metadata).toEqual(metadata);
  });

  it("keeps the comment and leaves out metadata above that", async () => {
    const response = await submit({
      metadata: { note: "x".repeat(64 * 1024 - 10) },
    });

    expect(response.status).toBe(201);
    expect(storedData()).toMatchObject({
      comment: validFeedbackPayload.comment,
      metadata: undefined,
    });
  });

  it.each([101, 25_000])(
    "keeps the comment and leaves out metadata of %i levels",
    async (levels) => {
      const depth = levels - 1;
      const response = await POST(
        submitRequest(
          feedbackFormData({
            rawData: JSON.stringify({
              ...validFeedbackPayload,
              metadata: { note: "nested" },
            }).replace('"nested"', "[".repeat(depth) + "]".repeat(depth)),
          }),
        ),
      );

      expect(response.status).toBe(201);
      expect(storedData()).toMatchObject({
        comment: validFeedbackPayload.comment,
        metadata: undefined,
      });
    },
  );

  it.each([
    [
      "Trail",
      { diagnosticTrail: { console: Array(30_000).fill({}), network: [] } },
    ],
    ["list of changes", { suggestedChanges: Array(30_000).fill({}) }],
  ])("answers a %s far too long in a few words", async (_case, data) => {
    const response = await submit(data);

    expect(response.status).toBe(422);
    expect((await response.text()).length).toBeLessThan(1000);
    expect(widgetApiPrisma.feedback.create).not.toHaveBeenCalled();
  });

  it("names the first wrong entries of a list, not every one", async () => {
    const response = await submit({
      diagnosticTrail: { console: Array(10_000).fill({}), network: [] },
    });

    expect(response.status).toBe(422);
    const { details } = (await response.json()) as {
      details: { fieldErrors: { diagnosticTrail: string[] } };
    };
    expect(details.fieldErrors.diagnosticTrail).toHaveLength(100);
  });
});
