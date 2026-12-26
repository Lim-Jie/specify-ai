import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SpecifyClient } from "../api-client";
import { FeedbackReferenceSchema } from "../schemas";

export function registerLinkFeedback(server: McpServer, client: SpecifyClient) {
  server.registerTool(
    "link_feedback",
    {
      title: "Link Feedback to GitHub",
      description:
        "Link a feedback item to the GitHub issue or pull request that tracks or fixes it, so the team can open it from the comment. Call it once you have opened or found one. An item can hold several links, and linking the same one again changes nothing.",
      inputSchema: {
        feedback_id: FeedbackReferenceSchema.describe(
          "The feedback item ID to link, or its ticket ID such as ACM-12",
        ),
        // The API holds the rule on what an address may be, and says it.
        url: z
          .string()
          .describe(
            "The address of the issue or pull request, such as https://github.com/acme/web/pull/12",
          ),
      },
    },
    async ({ feedback_id, url }) => {
      try {
        const link = await client.linkFeedback(feedback_id, url);
        return {
          content: [
            {
              type: "text" as const,
              text: `Feedback ${link.feedbackId} linked to ${link.url}.`,
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        return {
          content: [{ type: "text" as const, text: `Error: ${message}` }],
          isError: true,
        };
      }
    },
  );
}
