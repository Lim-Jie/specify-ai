import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SpecifyClient } from "../api-client";
import { FeedbackReferenceSchema, FeedbackStatusEnum } from "../schemas";

export function registerUpdateFeedbackStatus(
  server: McpServer,
  client: SpecifyClient,
) {
  server.registerTool(
    "update_feedback_status",
    {
      title: "Update Feedback Status",
      description:
        "Update the status of a feedback item as you work on it. The user asks for work on a 'new' item: set 'approved', since the request is its acceptance. You start: 'in_progress'. The pull request (merge request) exists or the problem is fixed: 'resolved', which you never leave out. Work that stops half way stays 'in_progress'. 'partially_approved', 'rejected' and 'closed' (archived) are the team's decision, which the reviewer sees: set one only when the user says so, and do not work on a rejected item unless told to. Never change an item you were not asked about.",
      inputSchema: {
        feedback_id: FeedbackReferenceSchema.describe(
          "The feedback item ID to update, or its ticket ID such as ACM-12",
        ),
        status: FeedbackStatusEnum.describe("The new status"),
      },
    },
    async ({ feedback_id, status }) => {
      try {
        const result = await client.updateFeedbackStatus(feedback_id, status);
        return {
          content: [
            {
              type: "text" as const,
              text: `Feedback ${result.id} status updated to "${result.status}".`,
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
