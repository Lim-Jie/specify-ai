import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getVoiceConversation } from "./get-voice-conversation";

type Db = NonNullable<Parameters<typeof getVoiceConversation>[1]>;

const input = { conversationId: "conversation_1", userId: "user_1" };
const conversation = {
  id: "conversation_1",
  createdAt: new Date("2026-03-03T10:00:00.000Z"),
  project: { organizationId: "org_1" },
  reviewer: { name: "Dana" },
  messages: [],
  feedback: [
    {
      id: "feedback_1",
      comment: "Make the button larger",
      status: "new",
      requestType: "something-else",
    },
  ],
};

const fakeDb = (row: unknown, member: unknown) =>
  ({
    voiceConversation: { findUnique: vi.fn().mockResolvedValue(row) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
  }) as unknown as Db;

describe("getVoiceConversation", () => {
  it("reports an unknown conversation as not found", async () => {
    await expect(
      getVoiceConversation(input, fakeDb(null, null)),
    ).rejects.toThrow(NotFoundError);
  });

  it("refuses someone outside the Project's Organization", async () => {
    await expect(
      getVoiceConversation(input, fakeDb(conversation, null)),
    ).rejects.toThrow(ForbiddenError);
  });

  it("gives a member the conversation, with its comments", async () => {
    const result = await getVoiceConversation(
      input,
      fakeDb(conversation, { id: "member_1" }),
    );
    expect(result).not.toHaveProperty("project");
    expect(result.feedback).toEqual([
      expect.objectContaining({ id: "feedback_1", requestType: null }),
    ]);
  });
});
