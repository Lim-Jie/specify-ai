import { describe, expect, it } from "vitest";
import { buildLocalAgentPrompt } from "./build-local-agent-prompt";

const prompt = buildLocalAgentPrompt({
  projectName: "Tanah Ceramics",
  projectId: "proj_abc123",
  origin: "http://localhost:3100",
  voiceAddress: "ws://localhost:7880",
});

describe("buildLocalAgentPrompt", () => {
  it("names the project and the dashboard it lives on", () => {
    expect(prompt).toContain(
      "http://localhost:3100, where this site is the project Tanah Ceramics.",
    );
  });

  it("puts the project and the dashboard into each way of adding Specify", () => {
    expect(prompt).toContain(
      'projectId="proj_abc123"\n    apiOrigin="http://localhost:3100"',
    );
    expect(prompt).toContain(
      'projectId: "proj_abc123",\n  apiOrigin: "http://localhost:3100"',
    );
    expect(prompt).toContain(
      'src="http://localhost:3100/specify.js"\n  data-project-id="proj_abc123"',
    );
  });

  it("lets a security policy reach the dashboard and the voice server", () => {
    expect(prompt).toContain(
      "connect-src http://localhost:3100 ws://localhost:7880;",
    );
  });

  it("sends the reader to their site and to a PIN", () => {
    expect(prompt).toContain("http://localhost:3000/?specify");
    expect(prompt).toContain("a PIN from http://localhost:3100/users");
  });

  it("never has the agent handle a Claude credential", () => {
    expect(prompt).toContain("Never ask me for a token or a password.");
  });

  it("closes every code block it opens", () => {
    expect(prompt.match(/```/g)).toHaveLength(8);
  });
});
