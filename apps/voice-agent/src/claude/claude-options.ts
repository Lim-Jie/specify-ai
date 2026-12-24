import type {
  McpSdkServerConfigWithInstance,
  Options,
  SDKSystemMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { Effort } from "@workspace/voice-protocol";
import path from "node:path";

/** The name Claude sees in front of each of our tools: `mcp__page__…`. */
export const PAGE_SERVER_NAME = "page";
const PAGE_TOOL_PREFIX = `mcp__${PAGE_SERVER_NAME}__`;

/**
 * All the Claude process gets from ours. The LiveKit keys and the service
 * secret are not on this list, and must never be: page text reaches Claude.
 */
const PASSED_VARIABLES = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TMPDIR",
  "TZ",
  "LANG",
  "LC_ALL",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
] as const;

/**
 * How Claude signs in: the Organization's Anthropic API key, this server's own,
 * or the Claude Code sign-in of the machine it runs on, which Anthropic's own
 * flow made. Specify never holds a subscription's credentials.
 */
export type ClaudeLogin =
  | { kind: "api-key"; apiKey: string }
  | { kind: "server-key"; apiKey: string }
  | { kind: "local" };

type ClaudeLoginInput = {
  /** The key of the Project's Organization, from the dashboard. */
  organizationKey: string | null;
  /** Whether the dashboard lets the Organization run on the subscription. */
  claudeSubscription: boolean;
  /** The key of this server. */
  serverKey: string | undefined;
  canUseLocalLogin: boolean;
};

/**
 * Null when Claude has nothing it may sign in with. The order is the
 * dashboard's, so that what it shows is what answers: the Organization's key,
 * then the subscription, then this server's key.
 */
export function chooseClaudeLogin({
  organizationKey,
  claudeSubscription,
  serverKey,
  canUseLocalLogin,
}: ClaudeLoginInput): ClaudeLogin | null {
  if (organizationKey) return { kind: "api-key", apiKey: organizationKey };
  // Both must agree: the dashboard knows the Organization, and this machine
  // knows it is not a production server.
  if (claudeSubscription && canUseLocalLogin) return { kind: "local" };
  return serverKey ? { kind: "server-key", apiKey: serverKey } : null;
}

type ClaudeEnvInput = {
  env: NodeJS.ProcessEnv;
  login: ClaudeLogin;
  dataDir: string;
};

export function buildClaudeEnv({ env, login, dataDir }: ClaudeEnvInput) {
  const passed = PASSED_VARIABLES.flatMap((name) =>
    env[name] === undefined ? [] : [[name, env[name]] as const],
  );
  return {
    ...Object.fromEntries(passed),
    // Without these two, the owner's own connectors (Gmail, Figma…) and notes
    // load into a session that reads untrusted pages.
    ENABLE_CLAUDEAI_MCP_SERVERS: "false",
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
    CLAUDE_AGENT_SDK_CLIENT_APP: "specify-voice-agent",
    ...credentials({ env, login, dataDir }),
  };
}

function credentials({ env, login, dataDir }: ClaudeEnvInput) {
  if (login.kind === "local") {
    // The macOS keychain entry is named after the config folder, so the local
    // login is only found from the folder it was made in.
    return env.CLAUDE_CONFIG_DIR === undefined
      ? {}
      : { CLAUDE_CONFIG_DIR: env.CLAUDE_CONFIG_DIR };
  }
  return {
    ANTHROPIC_API_KEY: login.apiKey,
    // Sessions are files in here, and the data folder outlives a deployment.
    // Its own folder also keeps a Claude Code sign-in of this machine out.
    CLAUDE_CONFIG_DIR: path.join(dataDir, "claude"),
  };
}

/** An empty folder: Claude files its sessions under the folder it runs in. */
export function claudeWorkDir(dataDir: string) {
  return path.join(dataDir, "claude-workdir");
}

type ClaudeOptionsInput = {
  model: string;
  effort: Effort;
  systemPrompt: string;
  pageServer: McpSdkServerConfigWithInstance;
  pageToolNames: string[];
  resume: string | null;
  env: Record<string, string | undefined>;
  dataDir: string;
  onStderr: (text: string) => void;
};

export function buildClaudeOptions(input: ClaudeOptionsInput): Options {
  return {
    model: input.model,
    effort: input.effort,
    systemPrompt: input.systemPrompt,
    includePartialMessages: true,
    ...(input.resume !== null && { resume: input.resume }),
    // Saves the extra request Claude Code makes to name a session.
    title: "Specify voice conversation",
    cwd: claudeWorkDir(input.dataDir),
    env: input.env,
    stderr: input.onStderr,

    // The page Claude reads is untrusted, so it gets our page tools and nothing
    // else: no built-in tool, no settings file, no connector.
    tools: [],
    skills: [],
    settingSources: [],
    strictMcpConfig: true,
    permissionMode: "dontAsk",
    mcpServers: { [PAGE_SERVER_NAME]: input.pageServer },
    allowedTools: input.pageToolNames.map((name) => PAGE_TOOL_PREFIX + name),
    // A typed "@/etc/passwd" or "/command" stays text.
    verbatimPrompts: true,
  };
}

export class UnsafeToolsError extends Error {
  override name = "UnsafeToolsError";
}

/**
 * The options above ask for our tools only. This checks what Claude Code
 * really loaded, since an update could change a default.
 */
export function assertOnlyPageTools(
  init: Pick<SDKSystemMessage, "tools" | "mcp_servers">,
  pageToolNames: string[],
) {
  const expected = new Set(
    pageToolNames.map((name) => PAGE_TOOL_PREFIX + name),
  );
  const unexpected = [
    ...init.tools.filter((name) => !expected.has(name)),
    ...init.mcp_servers
      .filter((server) => server.name !== PAGE_SERVER_NAME)
      .map((server) => `server ${server.name}`),
  ];
  if (unexpected.length > 0) {
    throw new UnsafeToolsError(
      `Claude was given more than the page tools: ${unexpected.join(", ")}.`,
    );
  }
  const missing = [...expected].filter((name) => !init.tools.includes(name));
  if (missing.length > 0) {
    throw new UnsafeToolsError(
      `Claude was not given these page tools: ${missing.join(", ")}.`,
    );
  }
}
