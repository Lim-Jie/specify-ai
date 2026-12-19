import { NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { createVoiceMessages } from "./create-voice-messages";

type Db = NonNullable<Parameters<typeof createVoiceMessages>[1]>;

const input = {
  conversationId: "conversation_1",
  messages: [
    {
      id: "4f0c7f0e-3d7e-4f59-9a43-6f6a3c1de002",
      role: "user" as const,
      text: "Make it bigger",
      at: "2026-03-03T10:00:00.000Z",
    },
  ],
};

function fakeDb(found: number) {
  const client = {
    voiceConversation: {
      updateMany: vi.fn().mockResolvedValue({ count: found }),
    },
    voiceMessage: { createMany: vi.fn() },
    $transaction: (run: (tx: unknown) => unknown) => run(client),
  };
  return client;
}

describe("createVoiceMessages", () => {
  it("skips a message it already stored", async () => {
    const db = fakeDb(1);
    await createVoiceMessages(input, db as unknown as Db);
    expect(db.voiceMessage.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          id: input.messages[0]?.id,
          conversationId: "conversation_1",
          at: new Date("2026-03-03T10:00:00.000Z"),
        }),
      ],
      skipDuplicates: true,
    });
  });

  it("refuses an unknown conversation", async () => {
    const db = fakeDb(0);
    await expect(
      createVoiceMessages(input, db as unknown as Db),
    ).rejects.toThrow(NotFoundError);
    expect(db.voiceMessage.createMany).not.toHaveBeenCalled();
  });
});
