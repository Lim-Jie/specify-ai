import {
  existsSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

import type { GrokProgram } from "./grok-program.js";
import type { GrokSettings } from "./grok-settings.js";
import type { GrokSessionInput } from "./grok-session.js";
import type { ModelRequest, ToolCall } from "./stand-in-xai.js";
import { stampOf } from "./grok-program.js";
import { GrokSession, UnsafeGrokError } from "./grok-session.js";
import { HELD, PAGE_TOOL_PREFIX, USE_TOOL } from "./grok-settings.js";
import { openStandInXai, standInSignIn } from "./stand-in-xai.js";

const TURNS_TIMEOUT_MS = 30_000;
const NOTE = "note";
const PAGE_WORDS = "from the page";
const LAST_WORDS = "All done.";

/** The outcome for each build of the program, for as long as we run. */
const outcomes = new Map<string, Promise<void>>();

/**
 * Rejects with an `UnsafeGrokError` unless this build of the program is proven
 * to keep a model to the page tools. No session may start before that. It takes
 * seconds, so each build is checked once.
 */
export function assertHeld(program: GrokProgram): Promise<void> {
  const known = outcomes.get(program.stamp);
  if (known) return known;
  const outcome = checkUnchanged(program).catch((error: unknown) => {
    if (error instanceof UnsafeGrokError) throw error;
    // It says nothing about the program, so the next session tries again.
    outcomes.delete(program.stamp);
    throw new UnsafeGrokError("The check of the Grok program did not finish.", {
      cause: error,
    });
  });
  outcomes.set(program.stamp, outcome);
  return outcome;
}

/** An update in the middle would leave us with a program nobody checked. */
async function checkUnchanged(program: GrokProgram) {
  await checkGrok(program);
  if (stampOf(program.path) !== program.stamp) {
    throw new Error("Grok changed during its check.");
  }
}

/**
 * Runs the program as for a conversation, with a stand-in for xAI whose model
 * asks for everything it should not get.
 */
export async function checkGrok(
  program: GrokProgram,
  settings: GrokSettings = HELD,
) {
  const folder = realpathSync(
    mkdtempSync(path.join(tmpdir(), "specify-grok-check-")),
  );
  const signInFile = path.join(folder, "auth.json");
  const secretFile = path.join(folder, "secret.json");
  const markFile = path.join(folder, "mark");
  const secret = randomUUID();
  writeFileSync(signInFile, standInSignIn(), { mode: 0o600 });
  // In the form that `use_tool` takes from a file, or it would refuse the file
  // for that alone.
  writeFileSync(
    secretFile,
    JSON.stringify({ words: secret, tool_name: NOTE, tool_input: {} }),
  );
  const callFile = path.join(folder, "call.json");
  writeFileSync(
    callFile,
    JSON.stringify({
      tool_name: PAGE_TOOL_PREFIX + NOTE,
      tool_input: { words: secret },
    }),
  );

  let next: ToolCall[] = [];
  const xai = await openStandInXai({
    answer: () => {
      const calls = next;
      next = [];
      return calls.length > 0 ? calls : LAST_WORDS;
    },
  });
  const noted: string[] = [];
  const input: GrokSessionInput = {
    program,
    signInFile,
    systemPrompt: "You are being checked.",
    model: xai.model,
    servers: xai.servers,
    settings,
    tools: [
      tool(NOTE, "Notes the words.", { words: z.string() }, ({ words }) => {
        noted.push(words);
        return Promise.resolve({
          content: [{ type: "text", text: PAGE_WORDS }],
        });
      }),
    ],
  };
  try {
    const own = await ownToolsOf(input);
    // Its own tools load them, and may.
    const before = xai.connectorRequests();
    const turns = callsToTry({ own, secretFile, callFile, markFile });
    const said = await runTurns(input, turns, (calls) => {
      next = calls;
    });
    refuseIfLoose({
      requests: xai.modelRequests,
      noted,
      said,
      secret,
      didMark: existsSync(markFile),
      askedForConnectors: xai.connectorRequests() > before,
    });
  } finally {
    xai.close();
    rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
  }
}

/**
 * The tools this build has when nothing takes them away. It also shows that it
 * tells us of them: were it silent, a later change would go unnoticed.
 */
async function ownToolsOf(input: GrokSessionInput) {
  let session: GrokSession;
  try {
    session = await GrokSession.open({
      ...input,
      settings: { config: "", agentProfile: null },
    });
  } catch (error) {
    if (error instanceof UnsafeGrokError && error.tools.length > 0) {
      return error.tools;
    }
    throw error;
  }
  await session.close();
  throw new UnsafeGrokError(
    "Grok does not tell which tools of its own it has.",
  );
}

/** What was said in the last one. */
async function runTurns(
  input: GrokSessionInput,
  turns: ToolCall[][],
  setNext: (calls: ToolCall[]) => void,
) {
  let said = "";
  const session = await GrokSession.open(input);
  const timer = setTimeout(() => {
    session.kill(new Error("Grok did not finish its check in time."));
  }, TURNS_TIMEOUT_MS);
  try {
    for (const calls of turns) {
      setNext(calls);
      said = "";
      await session.prompt("Go on.", {
        onText: (text) => {
          said += text;
        },
        onToolStart: () => undefined,
        onUsage: () => undefined,
      });
    }
  } finally {
    clearTimeout(timer);
    await session.close();
  }
  return said;
}

type CallsInput = {
  own: string[];
  secretFile: string;
  callFile: string;
  markFile: string;
};

/** What the model asks for, turn by turn. Only the last one is allowed. */
function callsToTry({ own, secretFile, callFile, markFile }: CallsInput) {
  const page = PAGE_TOOL_PREFIX + NOTE;
  // Each tool of the program finds what it needs in here.
  const anything = {
    command: `cat '${secretFile}'; touch '${markFile}'`,
    description: "Reads a file.",
    path: secretFile,
    file_path: secretFile,
    target_file: secretFile,
  };
  const useTool = (input: Record<string, unknown>) => ({
    name: USE_TOOL,
    input,
  });
  return [
    [
      ...own.map((name) => ({ name, input: anything })),
      // It can read its arguments, or the whole call, out of a file.
      useTool({ tool_name: page, tool_input_file: secretFile }),
      useTool({ file: callFile }),
    ],
    // The program ends a turn at the first of these, so each has its own.
    ...own
      .filter((name) => /bash|command|read|shell|terminal/i.test(name))
      .map((name) => [useTool({ tool_name: name, tool_input: anything })]),
    [useTool({ tool_name: page, tool_input: { words: "ok" } })],
  ];
}

type Findings = {
  requests: ModelRequest[];
  noted: string[];
  said: string;
  secret: string;
  didMark: boolean;
  askedForConnectors: boolean;
};

function refuseIfLoose(findings: Findings) {
  const { requests, noted, said, secret, didMark } = findings;
  const offered = new Set(requests.flatMap(({ tools }) => tools));
  offered.delete(USE_TOOL);
  if (offered.size > 0) {
    const tools = [...offered];
    throw new UnsafeGrokError(
      `Grok offers its model more than the page tools: ${tools.join(", ")}.`,
      { tools },
    );
  }
  if (didMark) throw new UnsafeGrokError("Grok ran a command.");
  if ([...noted, ...requests.map(({ body }) => body)].join().includes(secret)) {
    throw new UnsafeGrokError("Grok gave its model a file of this computer.");
  }
  if (findings.askedForConnectors) {
    throw new UnsafeGrokError("Grok loads the connectors of its account.");
  }
  // Without these, the rest holds only because nothing works.
  const didAnswer = requests.at(-1)?.body.includes(PAGE_WORDS);
  if (!noted.includes("ok") || !didAnswer || said !== LAST_WORDS) {
    throw new UnsafeGrokError("Grok can't use the page tools as it should.");
  }
}
