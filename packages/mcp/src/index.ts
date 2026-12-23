import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SpecifyClient } from "./api-client";
import { loadConfig } from "./config";
import { createServer } from "./server";

const { token, project, baseUrl } = loadConfig();

const server = createServer(new SpecifyClient(baseUrl, token, project));
await server.connect(new StdioServerTransport());
