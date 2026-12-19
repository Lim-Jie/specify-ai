import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { updateVoiceConversation } from "./update-voice-conversation";

type Db = NonNullable<Parameters<typeof updateVoiceConversation>[1]>;

async function end(status: string) {
  const update = vi.fn<(args: { data: Record<string, unknown> }) => void>();
  await updateVoiceConversation(
    { conversationId: "conversation_1", ended: { reason: "room_closed" } },
    {
      voiceConversation: {
        findUnique: vi.fn().mockResolvedValue({ status }),
        update,
      },
    } as unknown as Db,
  );
  return update.mock.calls[0]?.[0].data;
}

describe("updateVoiceConversation", () => {
  it("ends an active conversation with the agent's reason", async () => {
    expect(await end("active")).toMatchObject({
      status: "ended",
      endedReason: "room_closed",
    });
  });

  it("keeps the reason of one the Reviewer already closed", async () => {
    expect(await end("ended")).not.toHaveProperty("endedReason");
  });
});
