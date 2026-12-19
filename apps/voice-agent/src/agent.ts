import { defineAgent } from "@livekit/agents";
import { z } from "zod";

import { readConfig } from "./config.js";
import { runConversation } from "./conversation.js";

/** Set by the web app when it mints the User's token. */
const JobMetadataSchema = z.object({ conversationId: z.string().min(1) });

/** LiveKit loads this file in a process of its own per conversation. */
export default defineAgent({
  entry: async (ctx) => {
    const metadata: unknown = JSON.parse(ctx.job.metadata);
    const { conversationId } = JobMetadataSchema.parse(metadata);
    await runConversation({ ctx, config: readConfig(), conversationId });
  },
});
