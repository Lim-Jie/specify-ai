import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import packageJson from "../package.json";
import { SpecifyClient } from "./api-client";
import { BASE_URL, PROJECT_ID } from "./testing/connect-tools";
import { createServer } from "./server";

async function connect() {
  const server = createServer(
    new SpecifyClient(BASE_URL, "test-token", PROJECT_ID),
  );
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "0.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

describe("createServer", () => {
  it("tells clients the version of this package", async () => {
    const client = await connect();
    expect(client.getServerVersion()).toEqual({
      name: "specify",
      version: packageJson.version,
    });
  });

  it("offers every tool", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "create_feedbacks",
      "get_feedback",
      "link_feedback",
      "list_feedbacks",
      "list_videos",
      "update_feedback_status",
    ]);
  });
});
