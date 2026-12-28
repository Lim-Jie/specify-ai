import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SpecifyClient } from "../api-client";
import { FeedbackStatusEnum, RequestTypeEnum } from "../schemas";

export function registerListFeedbacks(
  server: McpServer,
  client: SpecifyClient,
) {
  server.registerTool(
    "list_feedbacks",
    {
      title: "List Feedbacks",
      description:
        "List feedback items from Specify. Returns client feedback with page URL, CSS selector, click coordinates, viewport info, browser details, screenshot, the console logs and network requests captured before submission, and the Custom metadata the site attached (such as a user ID, release or tenant). Feedback left on a video carries the video id and a selection instead: the time in milliseconds and, when marked, a point or area in normalized 0..1 frame coordinates. Pass video_id (from list_videos) to list one video's feedback. Feedback with a recording carries one Recording line with its duration and, when known, its number of steps: call get_feedback with its ID to read the timeline of what the reviewer did. A narrated recording, where the reviewer spoke while browsing, is listed with the first sentence they said and no console or network logs: get_feedback returns its timeline and the transcript of what was said, under \"What's wrong\" and in the Timeline, and a pending transcript is worth a second get_feedback call a minute later. Feedback classified as frontend, backend or both carries its request type, and feedback left by voice also carries the reviewer's own words and a sentence on how it is now. Feedback with suggested changes lists their exact values and links the page before and after them: a recommendation the reviewer liked on a copy of the page, not finished code. Use format=markdown for agent-readable output. Workflow: list feedbacks → get one in full with get_feedback → set it to approved if it is new, then in_progress → fix the issue in code → attach the pull request with link_feedback and set it to resolved.",
      inputSchema: {
        status: FeedbackStatusEnum.optional().describe(
          "Filter by feedback status. 'new' has no decision yet, 'approved' and 'partially_approved' are agreed work nobody started, and 'rejected' will not be done",
        ),
        request_type: RequestTypeEnum.optional().describe(
          "Filter by the side of the product the feedback concerns. Feedback nobody classified is left out",
        ),
        page_url: z
          .string()
          .url()
          .optional()
          .describe("Filter by the page URL where feedback was submitted"),
        video_id: z
          .string()
          .uuid()
          .optional()
          .describe(
            "Filter by a video id from list_videos. Cannot be combined with page_url",
          ),
        format: z
          .enum(["json", "markdown"])
          .optional()
          .default("markdown")
          .describe("Response format. Use markdown for readable output"),
      },
    },
    async ({ status, request_type, page_url, video_id, format }) => {
      try {
        const result = await client.listFeedbacks({
          status,
          request_type,
          page_url,
          video: video_id,
          format,
        });

        if (typeof result === "string") {
          return { content: [{ type: "text" as const, text: result }] };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result, null, 2),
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
