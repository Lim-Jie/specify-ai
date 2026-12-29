import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { PAGE_SERVER_NAME } from "../claude/claude-options.js";

/** The one function the model is given. Our page tools run through it. */
export const USE_TOOL = "use_tool";
export const PAGE_TOOL_PREFIX = `${PAGE_SERVER_NAME}__`;
const TITLE_MODEL = "no-title";
const SANDBOX = "specify";

/**
 * All the program gets from our environment. The LiveKit keys and the service
 * secret are not on this list, and must never be: page text reaches Grok.
 */
const PASSED_VARIABLES = [
  "TZ",
  "LANG",
  "LC_ALL",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "SSL_CERT_FILE",
] as const;

/** What holds the program to our page tools. */
export type GrokSettings = {
  config: string;
  /** Null leaves the program its own tools. */
  agentProfile: Record<string, unknown> | null;
};

export const HELD: GrokSettings = {
  config: `disable_web_search = true

[cli]
auto_update = false

[ui]
permission_mode = "ask"
remember_tool_approvals = false

# "Read" also keeps ${USE_TOOL} from taking its arguments out of a file.
[permission]
deny = ["Bash", "Read", "Edit", "Write", "Grep", "WebFetch", "WebSearch"]
allow = ["MCPTool(${PAGE_TOOL_PREFIX}*)"]

[shell_environment_policy]
inherit = "none"

[features]
${off([
  "active_agent_messages",
  "ask_user_question",
  "backend_tools",
  "campaigns",
  "codebase_indexing",
  "feedback",
  "image_gen",
  "lsp_tools",
  "managed_config",
  "session_recap",
  "telemetry",
  "title_refresh",
  "turn_summary",
  "video_gen",
  "web_fetch",
  "write_file",
])}

[telemetry]
${off(["trace_upload"])}

[subagents]
${off(["enabled"])}

[memory]
${off(["enabled"])}

[memory_v2]
${off(["enabled"])}

[managed_mcps]
${off(["enabled", "gateway_tools_enabled"])}

# What other assistants on this computer were set up with.
${["claude", "cursor", "codex"]
  .map(
    (name) =>
      `[compat.${name}]\n${off(["agents", "hooks", "mcps", "rules", "skills"])}`,
  )
  .join("\n\n")}
`,
  agentProfile: {
    name: "specify-page",
    description: "Page tools only.",
    promptMode: "full",
    injectDefaultTools: false,
    // Without its search tool: the page tools are written out in our prompt,
    // which saves a round trip before the first word.
    toolConfig: { tools: [{ id: `GrokBuild:${USE_TOOL}` }] },
    discoverSkills: false,
    inheritSkills: false,
    agentsMd: false,
    permissionMode: "dontAsk",
    mcpInheritance: "none",
  },
};

function off(names: string[]) {
  return names.map((name) => `${name} = false`).join("\n");
}

type GrokFolderInput = {
  settings: GrokSettings;
  signInFile: string;
  /** An address of ours that refuses. */
  titleUrl: string;
};

/**
 * A home of its own for one run, so that nothing set up for the owner's own use
 * loads: no hook, skill, rule, connector or memory.
 */
export function createGrokFolder({
  settings,
  signInFile,
  titleUrl,
}: GrokFolderInput) {
  // The program refuses to start its sandbox in a folder behind a link.
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "specify-grok-")));
  const inside = (name: string) => path.join(root, name);
  for (const name of ["home", "grok", "work", "tmp"]) mkdirSync(inside(name));
  writeFileSync(
    inside("grok/config.toml"),
    `${settings.config}
# The program asks a model to name each session, on the owner's plan. This one
# never answers, and the session goes without.
[models]
session_summary = "${TITLE_MODEL}"
rate_limit_retry_threshold = 1

[mcp]
max_output_bytes = 200000

[model.${TITLE_MODEL}]
model = "${TITLE_MODEL}"
base_url = ${JSON.stringify(titleUrl)}
api_key = "none"
max_retries = 0
hidden = true
`,
  );
  // A profile of our own, since the program only warns when one of its own
  // can't be applied, and refuses to start with this one.
  writeFileSync(
    inside("grok/sandbox.toml"),
    `[profiles.${SANDBOX}]
extends = "strict"
restrict_network = true
# It renews the sign-in, and the old one stops working.
read_write = [${JSON.stringify(path.dirname(signInFile))}]
`,
  );
  return {
    work: inside("work"),
    args: ["--sandbox", SANDBOX, "agent", "--no-leader", "stdio"],
    env: (from: NodeJS.ProcessEnv): Record<string, string> => ({
      ...Object.fromEntries(
        PASSED_VARIABLES.flatMap((name) => {
          const value = from[name];
          return value === undefined ? [] : [[name, value]];
        }),
      ),
      // Our page server is on this computer, whatever leads to the internet.
      NO_PROXY: [from.NO_PROXY, "127.0.0.1", "localhost"]
        .filter(Boolean)
        .join(","),
      PATH: "/usr/bin:/bin",
      HOME: inside("home"),
      TMPDIR: inside("tmp"),
      GROK_HOME: inside("grok"),
      GROK_AUTH_PATH: signInFile,
      GROK_DISABLE_AUTOUPDATER: "1",
      GROK_WORKFLOWS: "0",
      GROK_GOAL: "0",
    }),
    remove: () => {
      rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
