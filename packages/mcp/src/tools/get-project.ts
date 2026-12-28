import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SpecifyClient } from "../api-client";

export function registerGetProject(server: McpServer, client: SpecifyClient) {
  server.registerTool(
    "get_project",
    {
      title: "Get Project",
      description:
        "Get the configured Specify project and the tools it uses: its GitHub repository, Jira project, Linear team, Trello board and Slack channel, each null when it is not connected. Call it once before you open a pull request or create a ticket, to do it in the right place. When createsIssues is true, Specify is set to open an issue there for each new item: look for that one before you create another.",
      inputSchema: {},
    },
    async () => {
      try {
        const result = await client.getProject();
        return {
          content: [
            { type: "text" as const, text: JSON.stringify(result, null, 2) },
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
