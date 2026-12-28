import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BASE_URL,
  connectTools,
  fetchStub,
  PROJECT_ID,
} from "../testing/connect-tools";
import { registerGetProject } from "./get-project";

const PROJECT = {
  id: PROJECT_ID,
  name: "Acme",
  integrations: {
    github: {
      repository: "acme/web",
      url: "https://github.com/acme/web",
      createsIssues: false,
    },
    jira: null,
    linear: null,
    trello: null,
    slack: null,
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

async function callGetProject() {
  const client = await connectTools(registerGetProject);
  return client.callTool({ name: "get_project", arguments: {} });
}

describe("get_project", () => {
  it("returns the configured Project with the tools it uses", async () => {
    vi.stubGlobal(
      "fetch",
      fetchStub({
        [`${BASE_URL}/api/v1/agent/project`]: (url) =>
          url.searchParams.get("project") === PROJECT_ID
            ? Response.json(PROJECT)
            : new Response(null, { status: 500 }),
      }),
    );

    const result = await callGetProject();

    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: "text", text: JSON.stringify(PROJECT, null, 2) },
    ]);
  });

  it("says that a server without this route has to be updated", async () => {
    // Next answers an unknown address with its own page.
    vi.stubGlobal(
      "fetch",
      async () => new Response("<!DOCTYPE html>", { status: 404 }),
    );

    const result = await callGetProject();

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      {
        type: "text",
        text: "Error: The Specify server does not know this request. It may be older than this MCP server: update it, or check SPECIFY_URL.",
      },
    ]);
  });

  it("passes on the API's own reason, a Project it does not find included", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json(
        { error: "Project not found", code: "NOT_FOUND" },
        { status: 404 },
      ),
    );

    const result = await callGetProject();

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      { type: "text", text: "Error: Project not found" },
    ]);
  });
});
