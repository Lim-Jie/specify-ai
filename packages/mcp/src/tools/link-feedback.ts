import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SpecifyClient } from "../api-client";
import { FeedbackReferenceSchema } from "../schemas";

export function registerLinkFeedback(server: McpServer, client: SpecifyClient) {
  server.registerTool(
    "link_feedback",
    {
      title: "Link Feedback",
      description:
        "Attach a GitHub pull request (merge request), a GitHub issue or a Jira ticket to a feedback item, so the team can open it from the comment. Always call it right after you open a pull request or create a ticket for an item. An item can hold several links, and linking the same one again changes nothing.",
      inputSchema: {
        feedback_id: FeedbackReferenceSchema.describe(
          "The feedback item ID to link, or its ticket ID such as ACM-12",
        ),
        // The API holds the rule on what an address may be, and says it.
        url: z
          .string()
          .describe(
            "Its address, such as https://github.com/acme/web/pull/12, or for a Jira ticket https://acme.atlassian.net/browse/PAY-12, which ends in its key",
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
          content: [
            { type: "text" as const, text: `Error: ${explain(message)}` },
          ],
          isError: true,
        };
      }
    },
  );
}

/** A server from before Jira links asks for a GitHub address, whatever it was given. */
function explain(message: string) {
  const isFromOlderServer =
    message.startsWith("Enter the address of a GitHub") &&
    !message.includes("Jira");
  return isFromOlderServer
    ? `${message} This Specify server links GitHub only: update it to link Jira tickets.`
    : message;
}
