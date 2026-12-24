import type { JobContext, llm } from "@livekit/agents";
import type {
  AnswerTime,
  ConversationBootstrap,
  PageContext,
  RecordUsage,
  RpcErrorCode,
  RpcReply,
  TurnRole,
} from "@workspace/voice-protocol";
import type { z } from "zod";
import { randomUUID } from "node:crypto";
import { inference, log, voice } from "@livekit/agents";
import { DisconnectReason, RoomEvent, RpcError } from "@livekit/rtc-node";
import {
  AGENT_RPC,
  ANSWER_TIME_ATTRIBUTE,
  CHAT_TOPIC,
  DEVELOPER_BUSY_ATTRIBUTE,
  MODEL_ATTRIBUTE,
  ModelSchema,
  PAGE_RPC,
  roomNameFor,
  USER_ABSENCE_TIMEOUT_MS,
  userIdentityFor,
} from "@workspace/voice-protocol";

import type { Config } from "./config.js";
import type { Reply } from "./page-agent.js";
import type { Allowance, LoggedMessage } from "./web-client.js";
import { ClaudeBrain } from "./claude/claude-brain.js";
import {
  buildClaudeEnv,
  chooseClaudeLogin,
  type ClaudeLogin,
} from "./claude/claude-options.js";
import {
  asData,
  buildSystemPrompt,
  buildTurnPrompt,
} from "./claude/claude-prompt.js";
import { buildDeveloperPrompt } from "./claude/developer-prompt.js";
import { Developer } from "./claude/developer.js";
import { spokenFailure } from "./claude/spoken-failure.js";
import { PageAgent, UnusedLlm } from "./page-agent.js";
import { DraftGuard } from "./page/draft-guard.js";
import { PageClient } from "./page/page-client.js";
import type { Tools } from "./page/page-tools.js";
import type { ToolUse } from "./page/tool-replies.js";
import { createDeveloperTools } from "./page/developer-tools.js";
import { createPageServer, createPageTools } from "./page/page-tools.js";
import { MeteredStt } from "./speech/metered-stt.js";
import { STT_SAMPLE_RATE } from "./speech/model-messages.js";
import { createStt, createTts } from "./speech/speech-providers.js";
import { followSpokenText } from "./speech/spoken-text.js";
import { UnansweredLines } from "./turn/unanswered-lines.js";
import { WholeTurns } from "./turn/whole-turns.js";
import { UserMicrophone } from "./user-microphone.js";
import { UserPresence } from "./user-presence.js";
import { WebClient } from "./web-client.js";

/** The Developer may need most of this before the Consultant speaks again. */
const SILENT_TOOLS_MS = 120_000;
/**
 * Sound that is handed over ahead of time. LiveKit keeps 200 ms, and a busy
 * machine can hold this process up for longer, which is heard as a gap.
 */
const AUDIO_AHEAD_MS = 600;
/** The first words of a sentence are usually there in half of this. */
const SLOW_WORDS_MS = 3_000;
/** Time for the answer to a last call to reach the page. */
const ANSWER_MS = 500;
/** A page that is still loading has not registered its handlers yet. */
const HANDLER_RETRY_MS = 500;
const HANDLER_RETRIES = 10;

type ConversationInput = {
  ctx: JobContext;
  config: Config;
  conversationId: string;
};

export async function runConversation(input: ConversationInput) {
  const { ctx, config, conversationId } = input;
  const web = new WebClient({
    ...config.web,
    conversationId,
    onError: (message, error) => {
      log().error({ error: describeError(error) }, message);
    },
  });
  try {
    // The room first: the User already sees "connecting".
    const [bootstrap] = await Promise.all([web.bootstrap(), ctx.connect()]);
    await new Conversation({ ...input, web, bootstrap }).start();
  } catch (error) {
    // Left open, the room would keep the next try silent too, see `#closeRoom`.
    await ctx.deleteRoom(roomNameFor(conversationId));
    throw error;
  }
}

type Parts = ConversationInput & {
  web: WebClient;
  bootstrap: ConversationBootstrap;
};

class Conversation {
  readonly #parts: Parts;
  readonly #identity: string;
  readonly #presence: UserPresence;
  readonly #page: PageClient;
  readonly #drafts = new DraftGuard();
  readonly #login: ClaudeLogin | null;
  readonly #brain: ClaudeBrain;
  readonly #developer: Developer;
  /** Aborted when the User speaks over the answer, which stops both Claudes. */
  #turnSignal = new AbortController().signal;
  readonly #session: voice.AgentSession;
  #allowance: Allowance;
  /** Messages already taken from LiveKit's history, by id. */
  readonly #taken = new Set<string>();
  readonly #wholeTurns = new WholeTurns((text) => {
    this.#session.generateReply({ userInput: text });
  });
  /** Said by the User, not yet logged. */
  readonly #unanswered = new UnansweredLines();
  /** Said by the User, not yet sent to Claude. */
  #said: string[] = [];
  /** Things Claude can't know, told with the next message. */
  #notes: string[] = [];
  #recentComments: ConversationBootstrap["recentComments"];
  #userUrl: string | undefined;
  readonly #greeted = Promise.withResolvers<undefined>();
  #hasHeard = false;
  #over = false;
  /** Closed by LiveKit, or by the agent's own `#closeRoom`. */
  #isRoomClosed = false;

  constructor(parts: Parts) {
    const { ctx, config, conversationId, web, bootstrap } = parts;
    this.#parts = parts;
    this.#login = chooseClaudeLogin({
      organizationKey: bootstrap.anthropicApiKey,
      claudeSubscription: bootstrap.claudeSubscription,
      serverKey: config.anthropicApiKey,
      canUseLocalLogin: config.canUseLocalLogin,
    });
    this.#identity = userIdentityFor(conversationId);
    this.#allowance = bootstrap.allowance;
    this.#recentComments = bootstrap.recentComments;
    this.#presence = new UserPresence({
      room: ctx.room,
      identity: this.#identity,
      absenceTimeoutMs: USER_ABSENCE_TIMEOUT_MS,
      onGone: () => void this.#leave("user_left"),
    });
    this.#page = new PageClient({
      send: (request) => this.#sendToPage(request),
      waitForUser: (timeoutMs) => this.#presence.waitForUser(timeoutMs),
    });
    const onToolUsed = ({ name, text }: ToolUse) => {
      this.#logUnanswered();
      this.#log({ role: "tool", toolName: name, text });
    };
    this.#developer = new Developer({
      login: this.#login?.kind ?? null,
      page: this.#page,
      brain: this.#createBrain({
        role: "developer",
        systemPrompt: buildDeveloperPrompt({
          projectName: bootstrap.project.name,
        }),
        tools: createDeveloperTools({ page: this.#page, onToolUsed }),
        // It starts afresh with each visit: what it tried is gone by then.
        resume: null,
        onSessionId: () => undefined,
      }),
      onBusy: (busy) =>
        void this.#show({ [DEVELOPER_BUSY_ATTRIBUTE]: String(busy) }),
    });
    this.#brain = this.#createBrain({
      role: "consultant",
      systemPrompt: buildSystemPrompt({
        projectName: bootstrap.project.name,
        reviewerName: bootstrap.reviewerName,
      }),
      tools: createPageTools({
        page: this.#page,
        drafts: this.#drafts,
        askDeveloper: (request) =>
          this.#developer.help(
            { ...request, model: this.#model },
            this.#turnSignal,
          ),
        onToolUsed,
      }),
      resume: bootstrap.claudeSessionId,
      onSessionId: (claudeSessionId) => {
        web.update({ claudeSessionId });
      },
    });
    this.#session = createSession({
      config,
      models: ctx.inferenceExecutor,
      projectName: bootstrap.project.name,
      listening: {
        microphone: new UserMicrophone(ctx.room, this.#identity),
        onFailure: (error) => {
          log().error(
            { error: describeError(error) },
            "The speech recogniser does not work.",
          );
          void this.#askToType();
        },
      },
    });
  }

  /** Both Claudes sign in the same way, and count toward the same bill. */
  #createBrain({
    tools,
    ...input
  }: {
    role: TurnRole;
    systemPrompt: string;
    tools: Tools;
    resume: string | null;
    onSessionId: (sessionId: string) => void;
  }) {
    const { config, web, bootstrap } = this.#parts;
    return new ClaudeBrain({
      ...input,
      model: bootstrap.model,
      effort: bootstrap.effort,
      createPageServer: () => createPageServer(tools),
      pageToolNames: tools.map((tool) => tool.name),
      env:
        this.#login &&
        buildClaudeEnv({
          env: process.env,
          login: this.#login,
          dataDir: config.dataDir,
        }),
      dataDir: config.dataDir,
      onUsage: (usage) => {
        web.recordUsage(usage, (allowance) => {
          this.#allowance = allowance;
        });
        this.#showAnswerTime(usage);
      },
      onLog: (message, error) => {
        log().warn({ error: error && describeError(error) }, message);
      },
    });
  }

  /** What the User chose, which they may change between two turns. */
  get #model() {
    const { ctx, bootstrap } = this.#parts;
    const user = ctx.room.remoteParticipants.get(this.#identity);
    const chosen = ModelSchema.safeParse(user?.attributes[MODEL_ATTRIBUTE]);
    return chosen.success ? chosen.data : bootstrap.model;
  }

  #showAnswerTime({ role, model, firstTextMs }: RecordUsage) {
    if (role !== "consultant" || firstTextMs === null) return;
    const time: AnswerTime = { model, firstTextMs };
    void this.#show({ [ANSWER_TIME_ATTRIBUTE]: JSON.stringify(time) });
  }

  /** Tells the screen something about the work. */
  async #show(attributes: Record<string, string>) {
    try {
      await this.#parts.ctx.room.localParticipant?.setAttributes(attributes);
    } catch (error) {
      // Only what the screen says of it is out of date.
      log().warn({ error: describeError(error) }, "Could not show the work.");
    }
  }

  async start() {
    const { ctx, bootstrap } = this.#parts;
    ctx.addShutdownCallback(() => this.#close());
    ctx.room.on(RoomEvent.Disconnected, (reason) => {
      this.#isRoomClosed = reason !== DisconnectReason.CLIENT_INITIATED;
    });
    this.#answerPage();
    this.#hearTypedMessages();
    this.#followSession();
    if (this.#allowance.allowed) this.#brain.warmUp();
    await this.#session.start({
      agent: new PageAgent({
        think: (chatCtx, reply, signal) => this.#think(chatCtx, reply, signal),
        completeTurn: (text) => this.#wholeTurns.complete(text),
      }),
      room: ctx.room,
      record: false,
      inputOptions: {
        audioSampleRate: STT_SAMPLE_RATE,
        participantIdentity: this.#identity,
        closeOnDisconnect: false,
        // See `#hearTypedMessages`.
        textEnabled: false,
      },
      outputOptions: { queueSizeMs: AUDIO_AHEAD_MS },
    });
    this.#tellRecogniserWhatIsSaid();
    if (!(await this.#presence.waitForUser(USER_ABSENCE_TIMEOUT_MS))) return;
    // Someone who began at once would take a greeting for not being heard.
    if (!this.#hasHeard) {
      this.#session.say(
        this.#allowance.allowed
          ? greeting(bootstrap)
          : limitReached(this.#allowance),
      );
    }
    this.#greeted.resolve(undefined);
    // After the greeting, so that nothing holds that up.
    if (this.#allowance.allowed) this.#developer.warmUp();
  }

  /** It then expects "yes, send it", and knows its echo from the User's voice. */
  #tellRecogniserWhatIsSaid() {
    const { stt, output } = this.#session;
    const { config } = this.#parts;
    if (config.stt.provider !== "soniox") return;
    if (!config.soniox.enableAgentTextInput) return;
    if (!(stt instanceof MeteredStt) || !output.audio) return;
    followSpokenText(output.audio, stt.pushAgentText);
  }

  /**
   * LiveKit's own handler drops what is typed right after a reload, when the
   * message overtakes the news that the User is back.
   */
  #hearTypedMessages() {
    const { room } = this.#parts.ctx;
    room.registerTextStreamHandler(CHAT_TOPIC, (reader, { identity }) => {
      if (identity !== this.#identity) return;
      const answer = async () => {
        const text = await reader.readAll();
        await this.#greeted.promise;
        this.#session.interrupt({ force: true });
        this.#session.generateReply({ userInput: text });
      };
      answer().catch((error: unknown) => {
        log().error(
          { error: describeError(error) },
          "Could not read a typed message.",
        );
      });
    });
  }

  async #askToType() {
    await this.#greeted.promise;
    if (this.#over) return;
    this.#session.say(
      "I can't hear you right now. Please type your message instead.",
    );
  }

  /** One turn: what the User said goes to Claude, and its words come back. */
  async #think(chatCtx: llm.ChatContext, reply: Reply, signal: AbortSignal) {
    this.#turnSignal = signal;
    const page = await this.#readPage();
    this.#takeMessages(chatCtx);
    if (!(await this.#mayAsk())) {
      reply.say(limitReached(this.#allowance));
      return;
    }
    const outcome = await this.#brain.ask({
      model: this.#model,
      prompt: () => this.#takePrompt(page),
      signal,
      onText: reply.say,
      onToolStart: reply.flush,
    });
    if (outcome.kind !== "failed") return;
    reply.say(` ${spokenFailure(outcome.failure, this.#login?.kind ?? null)}`);
  }

  async #readPage() {
    const reply = await this.#page.request(PAGE_RPC.context, {});
    if (!reply.ok) return null;
    this.#userUrl = reply.data.userUrl;
    return reply.data;
  }

  #takeMessages(chatCtx: llm.ChatContext) {
    for (const item of chatCtx.items) {
      if (item.type !== "message" || item.role !== "user") continue;
      if (this.#taken.has(item.id)) continue;
      this.#taken.add(item.id);
      const text = item.textContent?.trim();
      if (!text) continue;
      this.#said.push(text);
      this.#unanswered.add({
        text,
        at: item.createdAt,
        isSpoken: item.transcriptConfidence !== undefined,
      });
    }
  }

  #logUnanswered() {
    for (const { text, at } of this.#unanswered.take()) {
      this.#log({ role: "user", text }, at);
    }
  }

  /** The conversation is over, so nothing more is coming. */
  #logLastWords() {
    this.#logUnanswered();
    const text = this.#wholeTurns.stop();
    if (text) this.#log({ role: "user", text });
  }

  #takePrompt(page: PageContext | null) {
    if (this.#said.length > 0) this.#drafts.userSpoke();
    const { draft } = this.#drafts;
    const prompt = buildTurnPrompt({
      said: this.#said,
      page,
      notes: [
        ...this.#notes,
        ...(draft
          ? [
              `Draft on screen, not sent: ${asData(`${draft.title}. ${draft.comment}`)}`,
            ]
          : []),
      ],
      recentComments: this.#recentComments,
    });
    this.#said = [];
    this.#notes = [];
    this.#recentComments = [];
    return prompt;
  }

  /** The limit may have been raised, or reset, since the last turn. */
  async #mayAsk() {
    if (this.#allowance.allowed) return true;
    try {
      this.#allowance = (await this.#parts.web.bootstrap()).allowance;
    } catch (error) {
      log().error(
        { error: describeError(error) },
        "Could not check the allowance.",
      );
    }
    return this.#allowance.allowed;
  }

  #followSession() {
    const { AgentSessionEventTypes: Events } = voice;
    let speakingSince: number | null = null;
    this.#session.on(Events.UserStateChanged, ({ newState }) => {
      if (newState === "speaking") speakingSince ??= Date.now();
    });
    this.#session.on(Events.UserInputTranscribed, (heard) => {
      this.#hasHeard ||= heard.transcript.trim() !== "";
      this.#wholeTurns.heard(heard);
      const waitedMs = speakingSince === null ? 0 : Date.now() - speakingSince;
      speakingSince = null;
      // Rare, and not from Soniox itself. This tells when it happens.
      if (waitedMs > SLOW_WORDS_MS) log().warn({ waitedMs }, "Slow to hear.");
    });
    this.#session.on(Events.AgentStateChanged, ({ newState }) => {
      if (newState === "speaking") this.#logUnanswered();
    });
    this.#session.on(Events.ConversationItemAdded, ({ item }) => {
      if (item.type !== "message" || item.role !== "assistant") return;
      const text = item.textContent?.trim();
      if (!text) return;
      this.#logUnanswered();
      this.#log(
        { role: "assistant", text, interrupted: item.interrupted },
        item.createdAt,
      );
    });
    this.#session.on(Events.SpeechCreated, ({ source, speechHandle }) => {
      if (source !== "generate_reply") return;
      speechHandle.addDoneCallback((speech) => {
        if (speech.interrupted) this.#notes.push(cutOffNote(speech.chatItems));
        else this.#logUnanswered();
      });
    });
    this.#session.on(Events.Close, ({ error }) => {
      if (error) void this.#leave("failed");
    });
  }

  #answerPage() {
    this.#onPageCall(AGENT_RPC.draftDecision, ({ draftId, decision }) => {
      this.#drafts.closed(draftId);
      this.#notes.push(
        decision === "saved"
          ? "The user pressed Send on the draft. That comment is sent."
          : "The user pressed Discard on the draft. That draft is gone.",
      );
      this.#session.interrupt({ force: true });
      this.#session.say(decision === "saved" ? "Sent." : "Okay, discarded.");
    });
    this.#onPageCall(AGENT_RPC.interrupt, () => {
      this.#session.interrupt({ force: true });
    });
    this.#onPageCall(AGENT_RPC.end, async () => {
      // The page disconnects, and the room is closed, once this is answered.
      await this.#finish("user_ended");
      setTimeout(() => void this.#closeRoom("user_ended"), ANSWER_MS);
    });
  }

  #onPageCall<P>(
    call: { method: string; params: z.ZodType<P> },
    act: (params: P) => void | Promise<void>,
  ) {
    const answer = async (caller: string, payload: string) => {
      if (caller !== this.#identity) return refusal("refused");
      const params = parseJson(call.params, payload);
      if (params === undefined) return refusal("invalid_params");
      try {
        await act(params);
        return { ok: true, data: {} } as const;
      } catch (error) {
        log().error({ error: describeError(error) }, `${call.method} failed.`);
        return refusal("failed");
      }
    };
    this.#parts.ctx.room.localParticipant?.registerRpcMethod(
      call.method,
      async ({ callerIdentity, payload }) =>
        JSON.stringify(await answer(callerIdentity, payload)),
    );
  }

  async #sendToPage(request: {
    method: string;
    payload: string;
    timeoutMs: number;
  }) {
    const { localParticipant } = this.#parts.ctx.room;
    if (!localParticipant) throw new Error("The room is closed.");
    for (let attempt = 0; ; attempt++) {
      try {
        return await localParticipant.performRpc({
          destinationIdentity: this.#identity,
          method: request.method,
          payload: request.payload,
          responseTimeout: request.timeoutMs,
        });
      } catch (error) {
        const isLoading =
          error instanceof RpcError &&
          error.code === RpcError.ErrorCode.UNSUPPORTED_METHOD;
        if (!isLoading || attempt === HANDLER_RETRIES) throw error;
        await new Promise((resolve) => setTimeout(resolve, HANDLER_RETRY_MS));
      }
    }
  }

  #log(
    message: Omit<LoggedMessage, "id" | "at" | "pageUrl">,
    at: number = Date.now(),
  ) {
    this.#parts.web.logMessage({
      id: randomUUID(),
      at: new Date(at).toISOString(),
      ...(this.#userUrl !== undefined && { pageUrl: this.#userUrl }),
      ...message,
    });
  }

  async #leave(reason: string) {
    await this.#finish(reason);
    await this.#closeRoom(reason);
  }

  /** Stops talking and sends what is left to send, while the room is open. */
  async #finish(reason: string) {
    if (this.#over) return;
    this.#over = true;
    await this.#session.close();
    this.#logLastWords();
    this.#parts.web.update({ ended: { reason } });
    await this.#parts.web.flush();
  }

  /**
   * A room that outlives the agent would greet the next visit with silence: an
   * agent is sent only when the room is created.
   */
  async #closeRoom(reason: string) {
    const { ctx } = this.#parts;
    if (ctx.room.isConnected) await ctx.deleteRoom();
    ctx.shutdown(reason);
  }

  /** Runs however the job ends, a closed room or a new deployment included. */
  async #close() {
    const { ctx, web, conversationId } = this.#parts;
    const wasCutShort = !this.#over;
    this.#over = true;
    this.#presence.stop();
    await Promise.all([this.#brain.close(), this.#developer.close()]);
    this.#logLastWords();
    if (wasCutShort && !this.#presence.isHere) {
      web.update({ ended: { reason: "user_left" } });
    }
    await web.flush();
    // LiveKit has left the room by now, so it goes by name.
    if (wasCutShort && !this.#isRoomClosed) {
      await ctx.deleteRoom(roomNameFor(conversationId));
    }
  }
}

function createSession(input: Parameters<typeof createStt>[0]) {
  return new voice.AgentSession({
    stt: createStt(input),
    tts: createTts(input.config, input.models),
    llm: new UnusedLlm(),
    // Both run inside this process. LiveKit's other choices need its cloud.
    vad: new inference.VAD({ model: "silero" }),
    turnHandling: {
      turnDetection: new inference.TurnDetector({ version: "v1-mini" }),
      // One word over a reply, such as an "okay" while the Developer works,
      // goes unheard: it would stop both Claudes.
      interruption: { mode: "vad", minWords: 2 },
      // It would send Claude the same words twice.
      preemptiveGeneration: { enabled: false },
    },
    ttsReadIdleTimeout: SILENT_TOOLS_MS,
    forwardAudioIdleTimeout: SILENT_TOOLS_MS,
    userAwayTimeout: null,
  });
}

function greeting({ reviewerName, claudeSessionId }: ConversationBootstrap) {
  if (claudeSessionId !== null) return "Welcome back.";
  const firstName = reviewerName.trim().split(/\s+/)[0];
  return `Hi${firstName ? ` ${firstName}` : ""}. What would you like to change?`;
}

function limitReached({ reason }: Allowance) {
  return reason ?? "The usage limit is reached, so I can't answer right now.";
}

function cutOffNote(items: readonly llm.ChatItem[]) {
  const heard = items
    .flatMap((item) =>
      item.type === "message" ? [item.textContent ?? ""] : [],
    )
    .join("")
    .trim();
  return heard
    ? `Your last reply was cut off. The user heard only: "${asData(heard)}"`
    : "Your last reply was cut off before the user heard any of it.";
}

function refusal(code: RpcErrorCode): RpcReply<never> {
  return { ok: false, code, message: "The assistant did not take this call." };
}

/** The message only: an error object may carry the request it came from. */
function describeError(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error.";
}

function parseJson<T>(schema: z.ZodType<T>, text: string): T | undefined {
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    return undefined;
  }
}
