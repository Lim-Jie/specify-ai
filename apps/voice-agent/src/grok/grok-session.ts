import type { Effort, OfferedModel } from "@workspace/voice-protocol";
import { existsSync } from "node:fs";
import { EFFORT_LEVELS, OfferedModelSchema } from "@workspace/voice-protocol";
import { z } from "zod";

import type { Tools } from "../page/page-tools.js";
import type { ModelState } from "./grok-messages.js";
import type { GrokProgram } from "./grok-program.js";
import type { GrokSettings } from "./grok-settings.js";
import type { UsedTokens } from "./grok-usage.js";
import { PAGE_SERVER_NAME } from "../claude/claude-options.js";
import { AcpConnection, AcpError } from "./acp-connection.js";
import {
  AnsweredSchema,
  InitializedSchema,
  PermissionSchema,
  SessionSchema,
  UpdateSchema,
} from "./grok-messages.js";
import {
  createGrokFolder,
  HELD,
  PAGE_TOOL_PREFIX,
  USE_TOOL,
} from "./grok-settings.js";
import { sumUsage } from "./grok-usage.js";
import { openPageEndpoint } from "./page-endpoint.js";

const START_TIMEOUT_MS = 30_000;
/** How the program names a sign-in it already has. */
const SIGNED_IN = "cached_token";

/** Our own refusal to run it. */
export class UnsafeGrokError extends Error {
  override name = "UnsafeGrokError";
  /** What it had beyond the page tools, as far as it said. */
  readonly tools: string[];

  constructor(message: string, { tools = [], cause }: UnsafeDetails = {}) {
    super(message, { cause });
    this.tools = tools;
  }
}
type UnsafeDetails = { tools?: string[]; cause?: unknown };

export class GrokSignedOutError extends Error {
  override name = "GrokSignedOutError";
  constructor() {
    super("The Grok program is not signed in.");
  }
}

/** The sign-in does not offer it, or it needs a session of its own kind. */
export class GrokModelError extends Error {
  override name = "GrokModelError";
  constructor(model: string) {
    super(`Grok does not run this conversation on ${model}.`);
  }
}

export type GrokTurn = {
  onText: (text: string) => void;
  onToolStart: () => void;
  /** Once, and not at all when nothing is known to be used. */
  onUsage: (usage: UsedTokens) => void;
};

export type GrokSessionInput = {
  program: GrokProgram;
  signInFile: string;
  systemPrompt: string;
  tools: Tools;
  /** Null for the one that is the sign-in's own default. */
  model: string | null;
  /** It turned out to have more than the page tools, and was stopped. */
  onUnsafe?: (error: UnsafeGrokError) => void;
  settings?: GrokSettings;
  env?: NodeJS.ProcessEnv;
  /** Sends it to other servers than xAI's. */
  servers?: Record<string, string>;
};

/** One run of the program with one conversation in it. */
export class GrokSession {
  readonly #input: GrokSessionInput;
  readonly #tools: Set<string>;
  readonly #ready = Promise.withResolvers<undefined>();
  /** What it calls each running tool call, by the call's id. */
  readonly #calls = new Map<string, string | undefined>();
  /** What each finished answer of the model used, in this turn. */
  #used: UsedTokens[] = [];
  #didRefuseCall = false;
  #connection: AcpConnection | null = null;
  #clean: () => void = () => undefined;
  #id = "";
  #models: ModelState["availableModels"] = [];
  #turn: GrokTurn | null = null;
  #hasReported = false;
  #isConnected: boolean;

  private constructor(input: GrokSessionInput) {
    this.#input = input;
    this.#isConnected = input.tools.length === 0;
    this.#tools = new Set([
      USE_TOOL,
      ...input.tools.map(({ name }) => PAGE_TOOL_PREFIX + name),
    ]);
  }

  /** Rejects unless it is signed in and has our page tools and no other. */
  static async open(input: GrokSessionInput) {
    const session = new GrokSession(input);
    // It may be refused before anyone waits for it.
    session.#ready.promise.catch(() => undefined);
    const timer = setTimeout(() => {
      session.#connection?.kill(new Error("Grok did not start in time."));
    }, START_TIMEOUT_MS);
    try {
      await session.#start();
      return session;
    } catch (error) {
      await session.close();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  get models(): OfferedModel[] {
    return this.#models.flatMap(({ modelId, name }) => {
      const model = { id: modelId, name: name ?? modelId };
      const { data } = OfferedModelSchema.safeParse(model);
      return data ? [data] : [];
    });
  }

  /** Settles once the program has ended, however it came to that. */
  get ended() {
    return this.#connection?.ended ?? Promise.resolve();
  }

  async useModel(model: string) {
    try {
      await this.#set("model", model);
    } catch (error) {
      throw error instanceof AcpError ? new GrokModelError(model) : error;
    }
  }

  /** The nearest it knows, since a model takes only some of them. */
  async useEffort(model: string, effort: Effort) {
    const known = this.#models.find(({ modelId }) => modelId === model);
    const offered = EFFORT_LEVELS.filter((level) =>
      known?._meta?.reasoningEfforts.some(({ value }) => value === level),
    );
    const wanted = EFFORT_LEVELS.indexOf(effort);
    const nearest =
      offered.findLast((level) => EFFORT_LEVELS.indexOf(level) <= wanted) ??
      offered[0];
    if (nearest) await this.#set("reasoning_effort", nearest);
  }

  /** Settles when the turn is over, a cancelled one included. */
  async prompt(text: string, turn: GrokTurn) {
    this.#turn = turn;
    this.#used = [];
    this.#calls.clear();
    this.#didRefuseCall = false;
    let whole: UsedTokens | undefined;
    try {
      const { stopReason, _meta } = await this.#open().request(
        "session/prompt",
        {
          sessionId: this.#id,
          prompt: [{ type: "text", text }],
          _meta: { verbatim: true },
        },
        AnsweredSchema,
      );
      whole = _meta?.usage;
      return {
        stopReason,
        /** The program ends the turn when a call is refused. */
        didRefuseCall: this.#didRefuseCall,
      };
    } finally {
      this.#turn = null;
      const used = whole ?? sumUsage(this.#used);
      if (used) turn.onUsage(used);
    }
  }

  cancel() {
    this.#open().notify("session/cancel", { sessionId: this.#id });
  }

  kill(reason: Error) {
    this.#connection?.kill(reason);
  }

  async close() {
    await this.#connection?.close();
    this.#clean();
  }

  #open() {
    if (!this.#connection) throw new Error("Grok was not started.");
    return this.#connection;
  }

  async #set(configId: string, value: string) {
    await this.#open().request(
      "session/set_config_option",
      { sessionId: this.#id, configId, value },
      z.unknown(),
    );
  }

  async #start() {
    const { program, signInFile, settings = HELD, model } = this.#input;
    if (!existsSync(signInFile)) throw new GrokSignedOutError();
    const endpoint = await openPageEndpoint(this.#input.tools);
    const folder = createGrokFolder({
      settings,
      signInFile,
      titleUrl: endpoint.refusingUrl,
    });
    this.#clean = () => {
      endpoint.close();
      folder.remove();
    };
    this.#connection = new AcpConnection({
      command: program.path,
      args: folder.args,
      cwd: folder.work,
      env: {
        ...folder.env(this.#input.env ?? process.env),
        ...this.#input.servers,
      },
      onNotification: (method, params) => {
        this.#onNotification(method, params);
      },
      onRequest: (method, params) => {
        if (method !== "session/request_permission") return undefined;
        this.#didRefuseCall = true;
        return refusal(params);
      },
    });
    const { authMethods, _meta } = await this.#connection.request(
      "initialize",
      {
        protocolVersion: 1,
        clientCapabilities: {},
        clientInfo: { name: "specify", version: "1" },
      },
      InitializedSchema,
    );
    if (!authMethods.some(({ id }) => id === SIGNED_IN)) {
      throw new GrokSignedOutError();
    }
    this.#models = _meta?.modelState?.availableModels ?? [];
    const session = await this.#connection.request(
      "session/new",
      {
        cwd: folder.work,
        mcpServers:
          this.#input.tools.length === 0
            ? []
            : [
                {
                  type: "http",
                  name: PAGE_SERVER_NAME,
                  url: endpoint.url,
                  headers: [
                    {
                      name: "Authorization",
                      value: `Bearer ${endpoint.token}`,
                    },
                  ],
                },
              ],
        _meta: {
          agentProfile: settings.agentProfile,
          systemPromptOverride: this.#input.systemPrompt,
          ...(model !== null && { modelId: model }),
        },
      },
      SessionSchema,
    );
    this.#id = session.sessionId;
    this.#models = session.models.availableModels;
    // It takes its default for one it does not know, without a word.
    if (model !== null && session.models.currentModelId !== model) {
      throw new GrokModelError(model);
    }
    // Rejects as well when the program ends before it is ready.
    await Promise.race([
      this.#ready.promise,
      this.#connection.ended.then(() => {
        throw new Error("Grok ended while it started.");
      }),
    ]);
  }

  #onNotification(method: string, params: unknown) {
    if (method === "_x.ai/mcp_initialized") {
      const { data } = z.object({ mcpToolCount: z.number() }).safeParse(params);
      if (data?.mcpToolCount === this.#input.tools.length) {
        this.#isConnected = true;
        this.#checkReady();
      }
      return;
    }
    const { data } = UpdateSchema.safeParse(params);
    if (!data) return;
    const { update } = data;
    if (update.sessionUpdate === "agent_message_chunk") {
      this.#turn?.onText(update.content.text);
    }
    if (update.sessionUpdate === "response_completed") {
      this.#used.push(update.usage);
    }
    if (update.sessionUpdate === "available_commands_update") {
      this.#checkTools(update._meta?.tools ?? null);
    }
    if (update.sessionUpdate === "tool_call") {
      this.#calls.set(update.toolCallId, update._meta?.["x.ai/tool"].name);
      this.#turn?.onToolStart();
    }
    if (
      update.sessionUpdate === "tool_call_update" &&
      update.status === "completed"
    ) {
      const name =
        this.#calls.get(update.toolCallId) ?? "a tool without a name";
      if (!this.#tools.has(name)) this.#refuse(`It ran ${name}.`);
    }
  }

  /**
   * The settings ask for our tools only. This is what the program says it
   * really loaded, since an update could change a default. It says so before a
   * session is asked anything, and again after every change.
   */
  #checkTools(reported: string[] | null) {
    if (reported === null) {
      this.#refuse("It did not say which tools it has.");
      return;
    }
    const more = reported.filter((name) => !this.#tools.has(name));
    if (more.length > 0) {
      this.#refuse(
        `It has more than the page tools: ${more.join(", ")}.`,
        more,
      );
      return;
    }
    if (!reported.includes(USE_TOOL)) {
      this.#refuse("It can't use the page tools.");
      return;
    }
    this.#hasReported = true;
    this.#checkReady();
  }

  #checkReady() {
    if (this.#hasReported && this.#isConnected) this.#ready.resolve(undefined);
  }

  #refuse(what: string, tools: string[] = []) {
    const error = new UnsafeGrokError(
      `Grok is not held to the page tools. ${what}`,
      { tools },
    );
    this.#ready.reject(error);
    this.#connection?.kill(error);
    this.#input.onUnsafe?.(error);
  }
}

/** The page tools need no permission, so whatever asks for one is not ours. */
function refusal(params: unknown) {
  const { data } = PermissionSchema.safeParse(params);
  const reject = data?.options.find(({ kind }) => kind === "reject_once");
  return {
    outcome: reject
      ? { outcome: "selected", optionId: reject.optionId }
      : { outcome: "cancelled" },
  };
}
