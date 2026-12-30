import type { AgentServer } from "@livekit/agents";
import { fileURLToPath } from "node:url";
import { cli, ServerOptions } from "@livekit/agents";
import { AGENT_NAME } from "@workspace/voice-protocol";

import type { Config } from "./config.js";
import { ConfigError, readConfig } from "./config.js";
import { removeLeftFolders } from "./grok/temp-folder.js";
import { watchInference } from "./inference-watch.js";
import { reportModels } from "./report-models.js";
import { siblingModule } from "./sibling-module.js";
import { registerLocalModels } from "./speech/register-models.js";

/** Beyond this, speech made on this machine starts to lag. */
const MAX_CONVERSATIONS = 10;
/** The longest wait for open conversations to close. */
const CLOSE_MS = 10_000;
/**
 * How long a stop waits for open conversations to end before it closes them.
 * Two minutes short of stop_grace_period in docker-compose.yml, after which
 * Docker kills the process.
 */
const DRAIN_MS = 8 * 60_000;

const config = readConfigOrExit();

registerLocalModels({
  stt: config.stt.provider === "local",
  tts: config.tts.provider === "local",
});

if (config.stt.provider === null) {
  console.warn(
    "No speech to text is set up here. Only organizations with a key of their own are heard, and the others type. Set STT_PROVIDER=local to listen on this machine.",
  );
}

let worker: Pick<AgentServer, "close"> | undefined;

const stopWatching = watchInference({
  url: `http://127.0.0.1:${config.port}/`,
  onGone: () => {
    console.error("The speech models stopped. Ending, to be started again.");
    // Closes the open conversations: LiveKit sends no agent to a room that
    // lost one, so they would stay silent.
    const closed = worker?.close().catch(() => undefined);
    const deadline = new Promise((resolve) => setTimeout(resolve, CLOSE_MS));
    void Promise.race([closed, deadline]).then(() => process.exit(1));
  },
});

// An orderly end stops the models first, and may take its time after that.
process.once("SIGINT", stopWatching);
// Not `once`: a second SIGTERM, sent to the group and passed on by a parent,
// would otherwise end the process before it has closed.
process.on("SIGTERM", stopWatching);

if (config.canUseLocalLogin) removeLeftFolders();
reportModels(config);

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(siblingModule("agent")),
    agentName: AGENT_NAME,
    wsURL: config.livekit.url,
    apiKey: config.livekit.apiKey,
    apiSecret: config.livekit.apiSecret,
    host: "0.0.0.0",
    port: config.port,
    // One process is kept warm, so a conversation starts at once.
    numIdleProcesses: 1,
    // LiveKit's ten seconds were not enough on a busy machine.
    initializeProcessTimeout: 60_000,
    // LiveKit's own is an hour.
    drainTimeout: DRAIN_MS,
    // LiveKit's own measure is the CPU of the machine, which one sentence of
    // local speech fills for a moment.
    loadFunc: (server) => {
      worker = server;
      return Promise.resolve(server.activeJobs.length / MAX_CONVERSATIONS);
    },
    loadThreshold: 0.99,
  }),
);

function readConfigOrExit(): Config {
  try {
    return readConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
