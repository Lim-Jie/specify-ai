import { describe, expect, it } from "vitest";
import { buildLocalAgentPrompt } from "./build-local-agent-prompt";

const INPUT = {
  projectName: "Acme",
  projectId: "proj_abc123",
  origin: "http://localhost:3100",
  voiceAddress: "ws://localhost:7880",
  checkoutPath: "/home/dev/specify",
};

const prompt = buildLocalAgentPrompt(INPUT);

/** The prompt's code blocks, without their fences. */
function codeBlocks(text: string) {
  return [...text.matchAll(/```\w*\n([\s\S]*?)\n```/g)].map(
    (match) => match[1] ?? "",
  );
}

describe("buildLocalAgentPrompt", () => {
  describe("before installing", () => {
    it("has the reader confirm that the project is meant for this site", () => {
      expect(prompt).toContain(
        "Is the project Acme (`proj_abc123`) meant for this site?",
      );
      expect(prompt).toContain("wait for my answers");
    });

    it("sends the reader to the dashboard for a project of the site's own", () => {
      expect(prompt).toContain(
        'open http://localhost:3100/settings/developers/local, click Create project under "Create a project or pick one"',
      );
    });

    it("offers the local command that creates a project, in Specify's folder", () => {
      expect(prompt).toContain(
        'run `pnpm --filter web create:local-project "<site name>"` in `/home/dev/specify`',
      );
    });

    it("turns the voice assistant on and adds a reviewer with a PIN", () => {
      expect(prompt).toContain(
        "At http://localhost:3100/settings, switch on Voice assistant enabled and click Update.",
      );
      expect(prompt).toContain(
        "At http://localhost:3100/users, click Add user, enter my name and click Create.",
      );
    });

    it("checks the dashboard, the voice server and the voice agent, and what each one missing means", () => {
      expect(prompt).toContain(
        "- http://localhost:3100/specify.js, the dashboard.",
      );
      expect(prompt).toContain(
        "- http://localhost:7880, the voice server, which answers OK. Without it the widget works, but Talk to AI cannot connect.",
      );
      expect(prompt).toContain(
        "- http://localhost:3102, the voice agent, which answers OK. Without it Talk to AI connects, but nobody answers.",
      );
    });

    it("leaves out the voice server check when there is none", () => {
      const withoutVoice = buildLocalAgentPrompt({
        ...INPUT,
        voiceAddress: null,
      });

      expect(withoutVoice).not.toContain("the voice server, which answers OK");
      expect(withoutVoice).toContain("the voice agent, which answers OK");
    });

    it("stops only when the dashboard is down, and goes on without voice", () => {
      expect(prompt).toContain(
        "If the dashboard does not answer, stop and ask me to start Specify with `pnpm dev:all` in `/home/dev/specify`.",
      );
      expect(prompt).toContain(
        "If a voice service does not answer, tell me what that means and go on",
      );
    });

    it("says where Specify runs from", () => {
      expect(prompt).toContain(
        "It runs on this computer, from `/home/dev/specify`, with its dashboard at http://localhost:3100.",
      );
    });

    it("falls back to the reader's own clone when the dashboard cannot tell the folder", () => {
      const withoutPath = buildLocalAgentPrompt({
        ...INPUT,
        checkoutPath: null,
      });

      expect(withoutPath).toContain(
        "`pnpm dev:all` in the folder where I cloned Specify.",
      );
      expect(withoutPath).toContain(
        "It runs on this computer, with its dashboard at http://localhost:3100.",
      );
    });

    it("never has the agent handle a credential", () => {
      expect(prompt).toContain(
        "Never ask me for a token, a key or a password.",
      );
    });

    it("points to the page where another AI provider and the speech key go", () => {
      expect(prompt).toContain("/integrations");
      expect(prompt).toContain("a speech-to-text key, which I add there");
    });
  });

  describe("installing", () => {
    it("installs into the app that owns the root layout", () => {
      expect(prompt).toContain("`pnpm --filter <app> add specify-ai`");
      expect(prompt).toContain("In a monorepo, that is not the workspace root");
    });

    it("expects a minimum release age rule, and never loosens it for every package", () => {
      expect(prompt).toContain("`minimumReleaseAgeExclude`");
      expect(prompt).toContain("`minimumReleaseAgeStrict`");
      expect(prompt).toContain("tell me about the extra file it changed");
      expect(prompt).toContain("never loosen the rule for every package");
    });

    it("puts the project ID and the dashboard in the local env file", () => {
      expect(codeBlocks(prompt)).toContain(
        "SPECIFY_PROJECT_ID=proj_abc123\nSPECIFY_ORIGIN=http://localhost:3100",
      );
    });

    it("keeps the project ID and the dashboard out of the code an app runs", () => {
      const [, react, vite] = codeBlocks(prompt);

      for (const code of [react, vite]) {
        expect(code).not.toContain("proj_abc123");
        expect(code).not.toContain("localhost");
      }
    });

    it("renders nothing when either value is missing", () => {
      expect(prompt).toContain(
        "{projectId && apiOrigin ? (\n    <Specify projectId={projectId} apiOrigin={apiOrigin} />\n  ) : null}",
      );
      expect(prompt).toContain(
        "if (projectId && apiOrigin) init({ projectId, apiOrigin });",
      );
    });

    it("names the variables per framework", () => {
      expect(prompt).toContain("process.env.SPECIFY_PROJECT_ID");
      expect(prompt).toContain("`NEXT_PUBLIC_SPECIFY_PROJECT_ID`");
      expect(prompt).toContain("import.meta.env.VITE_SPECIFY_PROJECT_ID");
    });

    it("asks whether the change gets committed, and how to keep it off every branch", () => {
      expect(prompt).toContain("Should this change be committed?");
      expect(prompt).toContain(
        "the package manifest, the lockfile, perhaps the workspace config, the root layout and the local env file",
      );
      expect(prompt).toContain(
        "make the change in a separate git worktree, leave it uncommitted and never push it",
      );
    });

    it("leaves the manifest and lockfile alone for the script tag", () => {
      expect(prompt).toContain(
        "It needs no install, so leave the package manifest and the lockfile alone.",
      );
      expect(prompt).toContain(
        'src="http://localhost:3100/specify.js"\n  data-project-id="proj_abc123"',
      );
    });

    it("lets a Next.js server layout render the component with no wrapper", () => {
      expect(prompt).toContain(
        '`specify-ai/react` already starts with "use client"',
      );
    });

    it("says where to look for a security policy, and to say when there is none", () => {
      expect(prompt).toContain(
        "in the framework config's headers, in middleware, in the server or proxy config, and in meta tags. If you find none, say so.",
      );
      expect(prompt).toContain(
        "connect-src http://localhost:3100 ws://localhost:7880;",
      );
    });
  });

  describe("getting the site running", () => {
    it("follows the repo's own instructions and builds packages first", () => {
      expect(prompt).toContain("Follow the repo's own instructions");
      expect(prompt).toContain(
        "Build the workspace packages before the apps that use them.",
      );
    });

    it("leaves the reader's processes and ports alone", () => {
      expect(prompt).toContain("Check which ports are taken");
      expect(prompt).toContain("never stop a process you did not start");
      expect(prompt).toContain("leave my copy alone");
    });

    it("keeps a second copy from sharing sign-ins with the first or the dashboard", () => {
      expect(prompt).toContain("Browsers keep cookies per host, not per port.");
      expect(prompt).toContain("with the dashboard on localhost:3100");
      expect(prompt).toContain("or serve it on 127.0.0.1");
      expect(prompt).toContain("whose names start with `better-auth.`");
    });

    it("reports the addresses, the logs and what did not start", () => {
      expect(prompt).toContain(
        "tell me the addresses, where the logs are, and anything you could not start.",
      );
    });
  });

  describe("trying it", () => {
    it("checks the install without a PIN", () => {
      expect(prompt).toContain(
        "`x-api-key: proj_abc123` and `Origin: <the site's address>`",
      );
      expect(prompt).toContain(
        '`GET http://localhost:3100/api/v1/widget/config` answers 200 with `"enabled": true` and `"voiceEnabled": true`.',
      );
      expect(prompt).toContain(
        '`POST http://localhost:3100/api/v1/widget/access` with no body answers 422 "A PIN is required".',
      );
      expect(prompt).toContain("401 means a wrong project ID.");
    });

    it("uses the port the site runs on and a page that does not redirect", () => {
      expect(prompt).toContain("on the port it really runs on");
      expect(prompt).toContain("`http://localhost:<port>/login?specify`");
      expect(prompt).not.toContain("localhost:3000");
    });

    it("says which PIN to enter", () => {
      expect(prompt).toContain(
        "the one `create:local-project` printed, or the one on the user's card in http://localhost:3100/users",
      );
    });

    it("has the agent see the PIN box itself", () => {
      expect(prompt).toContain("check that the PIN box shows");
    });

    it("allows localhost and 127.0.0.1 on any port", () => {
      expect(prompt).toContain(
        "open the site on localhost or 127.0.0.1. Any port works there",
      );
    });

    it("explains what the assistant sees on a site behind a sign-in", () => {
      expect(prompt).toContain(
        "the assistant works in my own browser and opens the site's pages there, so it sees what my account sees.",
      );
    });
  });

  it("names no particular site", () => {
    expect(prompt).not.toMatch(/Tanah|demo shop's|example\.com/);
  });

  it("closes every code block it opens", () => {
    expect(prompt.match(/```/g)).toHaveLength(10);
  });
});
