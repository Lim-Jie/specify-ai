import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { version } from "../package.json";
import type { SpecifyClient } from "./api-client";
import { registerCreateFeedbacks } from "./tools/create-feedbacks";
import { registerGetFeedback } from "./tools/get-feedback";
import { registerLinkFeedback } from "./tools/link-feedback";
import { registerListFeedbacks } from "./tools/list-feedbacks";
import { registerListVideos } from "./tools/list-videos";
import { registerUpdateFeedbackStatus } from "./tools/update-feedback-status";

/** The MCP server with every tool, answering from the given API. */
export function createServer(client: SpecifyClient) {
  const server = new McpServer({ name: "specify", version });

  registerListFeedbacks(server, client);
  registerGetFeedback(server, client);
  registerListVideos(server, client);
  registerCreateFeedbacks(server, client);
  registerUpdateFeedbackStatus(server, client);
  registerLinkFeedback(server, client);

  return server;
}
