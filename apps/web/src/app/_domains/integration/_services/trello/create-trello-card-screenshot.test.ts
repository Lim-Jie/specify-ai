import { describe, expect, it, vi } from "vitest";
import { createTrelloCardScreenshot } from "./create-trello-card-screenshot";
import { TRELLO_ATTACHMENT_MAX_BYTES } from "./trello-client";
import { TrelloRequestError } from "./trello-request-error";

// The Trello cipher reads its key at module load in cloud mode. Vitest hoists
// this above the imports, so the key is set before they are evaluated.
vi.hoisted(() => {
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "b".repeat(64));
});

const SCREENSHOT = {
  key: "feedback-screenshots/project_1/shot.png",
  filename: "screenshot.png",
  mimeType: "image/png",
  size: BigInt(2048),
};

const FILE = Buffer.from("png-bytes");

function makeDeps(
  overrides: Partial<Parameters<typeof createTrelloCardScreenshot>[1]> = {},
) {
  return {
    readFile: vi.fn(async () => FILE),
    uploadAttachment: vi.fn(async () => ({ id: "attachment_1" })),
    ...overrides,
  };
}

describe("createTrelloCardScreenshot", () => {
  it("uploads the Screenshot to the card as its cover", async () => {
    const deps = makeDeps();

    const result = await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: SCREENSHOT,
        isCover: true,
      },
      deps,
    );

    expect(result).toEqual({ attached: true });
    expect(deps.uploadAttachment).toHaveBeenCalledWith(
      "organization_1",
      "card_1",
      {
        file: FILE,
        name: "screenshot.png",
        mimeType: "image/png",
        setCover: true,
      },
    );
  });

  it("keeps the cover when it uploads a second picture", async () => {
    const deps = makeDeps();

    await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: { ...SCREENSHOT, filename: "screenshot-after.png" },
        isCover: false,
      },
      deps,
    );

    expect(deps.uploadAttachment).toHaveBeenCalledWith(
      "organization_1",
      "card_1",
      {
        file: FILE,
        name: "screenshot-after.png",
        mimeType: "image/png",
        setCover: false,
      },
    );
  });

  it("does nothing for a Feedback without a Screenshot", async () => {
    const deps = makeDeps();

    const result = await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: null,
        isCover: true,
      },
      deps,
    );

    expect(result).toEqual({ attached: false, reason: "no_screenshot" });
    expect(deps.uploadAttachment).not.toHaveBeenCalled();
  });

  it("skips a Screenshot over Trello's attachment limit", async () => {
    const deps = makeDeps();

    const result = await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: { ...SCREENSHOT, size: TRELLO_ATTACHMENT_MAX_BYTES + 1 },
        isCover: true,
      },
      deps,
    );

    expect(result).toEqual({ attached: false, reason: "screenshot_too_large" });
    expect(deps.uploadAttachment).not.toHaveBeenCalled();
  });

  it("skips a Screenshot missing from storage", async () => {
    const deps = makeDeps({ readFile: vi.fn(async () => null) });

    const result = await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: SCREENSHOT,
        isCover: true,
      },
      deps,
    );

    expect(result).toEqual({ attached: false, reason: "screenshot_missing" });
  });

  it("never throws when the upload fails", async () => {
    const deps = makeDeps({
      uploadAttachment: vi.fn(async () => {
        throw new TrelloRequestError(
          413,
          "File too large",
          "/cards/card_1/attachments",
        );
      }),
    });

    const result = await createTrelloCardScreenshot(
      {
        organizationId: "organization_1",
        cardId: "card_1",
        screenshot: SCREENSHOT,
        isCover: true,
      },
      deps,
    );

    expect(result).toEqual({ attached: false, reason: "upload_failed" });
  });
});
