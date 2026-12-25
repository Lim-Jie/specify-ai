import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SpecifyClient } from "../api-client";
import { FeedbackReferenceSchema } from "../schemas";

// Kept well under the 5 MB per image that model APIs accept once base64-encoded.
export const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024;
const SCREENSHOT_TIMEOUT_MS = 10_000;

export function registerGetFeedback(server: McpServer, client: SpecifyClient) {
  server.registerTool(
    "get_feedback",
    {
      title: "Get Feedback",
      description:
        'Get one feedback item in full, as markdown, with its screenshot as an image. When the feedback has a recording, a Timeline section lists what the reviewer did before submitting (clicks, typing, navigations, scrolling), merged in time order with the console logs and network requests, and ends with the selected element. A narrated recording, where the reviewer spoke while browsing, comes with the transcript of what they said: each sentence sits in the Timeline at its instant, and the whole text is under "What\'s wrong" after the note. When the transcript is still pending, the document says so: call get_feedback again a minute later to read it. When the feedback carries suggested changes, a Suggested changes section lists the exact values the reviewer liked when they were tried on a copy of the page, and the page comes back as two images, before and after: they are a recommendation to build in the source, not finished code. Works for page and video feedback alike. Use the feedback ID or the ticket ID from list_feedbacks.',
      inputSchema: {
        feedback_id: FeedbackReferenceSchema.describe(
          "The feedback item ID, or its ticket ID such as ACM-12",
        ),
      },
    },
    // No `structuredContent`: at least one client drops images when it is present.
    async ({ feedback_id }) => {
      try {
        // Markdown first: it fills the steps cache, so the JSON request is cheap.
        const markdown = await client.getFeedbackMarkdown(feedback_id);
        const { screenshotUrl, screenshotAfterUrl } =
          await client.getFeedback(feedback_id);
        const [screenshot, screenshotAfter] = await Promise.all([
          screenshotUrl ? downloadScreenshot(screenshotUrl) : null,
          screenshotAfterUrl ? downloadScreenshot(screenshotAfterUrl) : null,
        ]);

        return {
          content: [
            textBlock(markdown),
            // Named only when there are two, and each on its own: either one
            // may be missing.
            ...(screenshot && screenshotAfterUrl
              ? [textBlock("The page before the suggested changes:")]
              : []),
            ...(screenshot ? [{ type: "image" as const, ...screenshot }] : []),
            ...(screenshotAfter
              ? [
                  textBlock("The page with the suggested changes:"),
                  { type: "image" as const, ...screenshotAfter },
                ]
              : []),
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

function textBlock(text: string) {
  return { type: "text" as const, text };
}

/** Null on any failure: the markdown still holds the Screenshot's link. */
async function downloadScreenshot(
  url: string,
): Promise<{ data: string; mimeType: string } | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(SCREENSHOT_TIMEOUT_MS),
    });
    if (!res.ok) return null;

    const mimeType = res.headers.get("content-type")?.split(";")[0]?.trim();
    if (!mimeType?.startsWith("image/")) return null;

    // Checked before reading when announced, and again on the bytes.
    const announced = Number(res.headers.get("content-length"));
    if (announced > MAX_SCREENSHOT_BYTES) return null;

    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.byteLength > MAX_SCREENSHOT_BYTES) return null;

    return { data: bytes.toString("base64"), mimeType };
  } catch {
    return null;
  }
}
