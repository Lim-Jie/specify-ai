import type { JobContext, llm } from "@livekit/agents";
import type {
  AnswerTime,
  ConversationBootstrap,
  PageContext,
  RecordUsage,
  RpcErrorCode,
  RpcReply,
} from "@workspace/voice-protocol";
import type { z } from "zod";
import { randomUUID } from "node:crypto";
import { APIStatusError, inference, log, voice } from "@livekit/agents";
import { DisconnectReason, RoomEvent, RpcError } from "@livekit/rtc-node";
import {
  AGENT_RPC,
  ANSWER_TIME_ATTRIBUTE,
  CHAT_TOPIC,
  CHATGPT_PLAN_ATTRIBUTE,
  DEVELOPER_BUSY_ATTRIBUTE,
  MODEL_ATTRIBUTE,
  PAGE_RPC,
  roomNameFor,
  USER_ABSENCE_TIMEOUT_MS,
  userIdentityFor,
} from "@workspace/voice-protocol";

import type { Brain } from "./brain.js";
import type { Config } from "./config.js";
import type { Reply } from "./page-agent.js";
import type { Allowance, LoggedMessage } from "./web-client.js";
import type { Login } from "./login.js";
import type { Ears } from "./speech/speech-providers.js";
import { keepOffered } from "./claude/claude-models.js";
import {
  asData,
  buildSystemPrompt,
  buildTurnPrompt,
} from "./claude/claude-prompt.js";
import { buildDeveloperPrompt } from "./claude/developer-prompt.js";
import { Developer } from "./claude/developer.js";
import { describeCutOff, describePress } from "./claude/turn-notes.js";
import { brainsOf } from "./create-brain.js";
import { chooseLogin } from "./login.js";
import { PageAgent, UnusedLlm } from "./page-agent.js";
import { DraftGuard } from "./page/draft-guard.js";
import { PageClient } from "./page/page-client.js";
import type { ToolUse } from "./page/tool-replies.js";
import { createDeveloperTools } from "./page/developer-tools.js";
import { createPageTools } from "./page/page-tools.js";
import { MeteredStt } from "./speech/metered-stt.js";
import { STT_SAMPLE_RATE } from "./speech/model-messages.js";
import { chooseEars, createStt, createTts } from "./speech/speech-providers.js";
import { followSpokenText } from "./speech/spoken-text.js";
import { spokenFailure } from "./spoken-failure.js";
import { INTERRUPTION, Replies } from "./turn/replies.js";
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
const SPEECH_KEY_PAGE = "the Integrations page of the Specify dashboard";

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
  readonly #login: Login | null;
  readonly #ears: Ears | null;
  readonly #brain: Brain;
  readonly #developer: Developer;
  /** Aborted when the User speaks over the answer, which stops both brains. */
  #turnSignal = new AbortController().signal;
  readonly #session: voice.AgentSession;
  readonly #replies: Replies;
  #allowance: Allowance;
  /** Messages already taken from LiveKit's history, by id. */
  readonly #taken = new Set<string>();
  readonly #wholeTurns = new WholeTurns((text) => {
    this.#session.generateReply({ userInput: text });
  });
  /** Said by the User, not yet logged. */
  readonly #unanswered = new UnansweredLines();
  /** Said by the User, not yet asked. */
  #said: string[] = [];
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
    this.#login = chooseLogin(bootstrap, config);
    this.#ears = chooseEars(bootstrap.speech, config);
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
    const createBrain = brainsOf({
      login: this.#login,
      effort: bootstrap.effort,
      dataDir: config.dataDir,
      askAgain: () => web.signIn(),
      onLog: (message, error) => {
        log().warn({ error: error && describeError(error) }, message);
      },
    });
    const { model } = bootstrap;
    const onUsage = (usage: RecordUsage) => {
      web.recordUsage(usage, (allowance) => {
        this.#allowance = allowance;
      });
      this.#showAnswerTime(usage);
    };
    this.#developer = new Developer({
      login: this.#login,
      page: this.#page,
      brain: createBrain({
        role: "developer",
        model,
        onUsage,
        systemPrompt: buildDeveloperPrompt({
          projectName: bootstrap.project.name,
        }),
        tools: createDeveloperTools({ page: this.#page, onToolUsed }),
        // It starts afresh with each visit: what it tried is gone by then.
        resume: null,
        history: [],
        onSessionId: () => undefined,
      }),
      onBusy: (busy) =>
        void this.#show({ [DEVELOPER_BUSY_ATTRIBUTE]: String(busy) }),
    });
    this.#brain = createBrain({
      role: "consultant",
      model,
      onUsage,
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
      history: bootstrap.history,
      onSessionId: (claudeSessionId) => {
        web.update({ claudeSessionId });
      },
    });
    this.#session = createSession({
      ears: this.#ears,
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
          void this.#askToType(error);
        },
      },
    });
    this.#replies = new Replies(this.#session, () => {
      this.#logUnanswered();
    });
  }

  /** What the User chose, which they may change between two turns. */
  get #model() {
    const { ctx, bootstrap } = this.#parts;
    const user = ctx.room.remoteParticipants.get(this.#identity);
    return keepOffered(user?.attributes[MODEL_ATTRIBUTE], bootstrap);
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
        audioEnabled: this.#ears !== null,
      },
      outputOptions: { queueSizeMs: AUDIO_AHEAD_MS },
    });
    this.#tellRecogniserWhatIsSaid();
    if (this.#login?.kind === "plan") {
      void this.#show({ [CHATGPT_PLAN_ATTRIBUTE]: "true" });
    }
    if (!(await this.#presence.waitForUser(USER_ABSENCE_TIMEOUT_MS))) return;
    // Someone who began at once would take a greeting for not being heard.
    if (!this.#hasHeard) {
      this.#session.say(
        this.#allowance.allowed
          ? greeting(bootstrap, this.#ears)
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
    if (this.#ears?.provider !== "soniox") return;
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
        await this.#replies.stop();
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

  async #askToType(error: Error) {
    await this.#greeted.promise;
    if (this.#over) return;
    const isTheirKey = this.#ears?.key && isRefusedKey(error);
    this.#session.say(
      isTheirKey
        ? `I can't hear you, because the speech-to-text key was refused. Please type your message instead, and ask the site's owner to check the key on ${SPEECH_KEY_PAGE}.`
        : "I can't hear you right now. Please type your message instead.",
    );
  }

  /** One turn: what the User said goes to the AI, and its words come back. */
  async #think(chatCtx: llm.ChatContext, reply: Reply, signal: AbortSignal) {
    this.#turnSignal = signal;
    const say = this.#replies.takeDown(reply.say);
    // The next reply starts while the one the User spoke over is still ending.
    const [page] = await Promise.all([
      this.#readPage(),
      this.#replies.settled(),
    ]);
    this.#takeMessages(chatCtx);
    if (!(await this.#mayAsk())) {
      say(limitReached(this.#allowance));
      return;
    }
    const outcome = await this.#brain.ask({
      model: this.#model,
      prompt: () => this.#takePrompt(page),
      signal,
      onText: say,
      onToolStart: reply.flush,
    });
    if (outcome.kind !== "failed") return;
    say(` ${spokenFailure(outcome.failure, this.#login)}`);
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
        ...this.#replies.takeCutOffs().flatMap(describeCutOff),
        ...this.#drafts.takePresses().map(describePress),
        ...(draft
          ? [
              `Draft on screen, not sent: ${asData(`${draft.title}. ${draft.comment}`)}`,
            ]
          : []),
      ],
      recentComments: this.#recentComments,
    });
    this.#said = [];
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
    this.#session.on(Events.Close, ({ error }) => {
      if (error) void this.#leave("failed");
    });
  }

  #answerPage() {
    this.#onPageCall(AGENT_RPC.draftDecision, ({ draftId, decision }) => {
      this.#drafts.pressed(draftId, decision);
      this.#replies.whenOver(() => {
        this.#confirmPress();
      });
    });
    this.#onPageCall(AGENT_RPC.interrupt, () => this.#replies.stop());
    this.#onPageCall(AGENT_RPC.end, async () => {
      // The page disconnects, and the room is closed, once this is answered.
      await this.#finish("user_ended");
      setTimeout(() => void this.#closeRoom("user_ended"), ANSWER_MS);
    });
  }

  /** Says so, and has the assistant go on with what else the User asked for. */
  #confirmPress() {
    const press = this.#drafts.lastPress;
    // Nobody pressed anything: it is told with what they say next.
    if (press?.decision === "lost") return;
    // Right after a question about the next draft, it would seem to answer it.
    if (!press || this.#drafts.draft) return;
    this.#session.say(
      press.decision === "saved" ? "Sent." : "Okay, discarded.",
    );
    if (press.draft.stillToDo) this.#session.generateReply();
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
    // Closing forces the reply to end, so all of it would be logged as said.
    // Refused only before the session runs, when nothing was said yet.
    await this.#replies.stop().catch(() => undefined);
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

type SessionInput = Omit<Parameters<typeof createStt>[0], "ears"> & {
  ears: Ears | null;
};

function createSession({ ears, ...input }: SessionInput) {
  return new voice.AgentSession({
    ...(ears && { stt: createStt({ ...input, ears }) }),
    tts: createTts(input.config, input.models),
    llm: new UnusedLlm(),
    // Both run inside this process. LiveKit's other choices need its cloud.
    vad: new inference.VAD({ model: "silero" }),
    turnHandling: {
      turnDetection: new inference.TurnDetector({ version: "v1-mini" }),
      interruption: INTERRUPTION,
      // It would ask the same thing twice.
      preemptiveGeneration: { enabled: false },
    },
    ttsReadIdleTimeout: SILENT_TOOLS_MS,
    forwardAudioIdleTimeout: SILENT_TOOLS_MS,
    userAwayTimeout: null,
  });
}

function greeting(
  { reviewerName, claudeSessionId, history = [] }: ConversationBootstrap,
  ears: Ears | null,
) {
  if (claudeSessionId !== null || history.length > 0) {
    return ears
      ? "Welcome back."
      : "Welcome back. I still can't hear you, so please type your message.";
  }
  const firstName = reviewerName.trim().split(/\s+/)[0];
  const hello = `Hi${firstName ? ` ${firstName}` : ""}.`;
  return ears
    ? `${hello} What would you like to change?`
    : `${hello} I can't hear you yet, because there is no speech-to-text key. Please type what you would like to change, and ask the site's owner to add a key on ${SPEECH_KEY_PAGE}.`;
}

/** Rather than a connection that broke, which may work in a moment. */
function isRefusedKey(error: Error) {
  return (
    error instanceof APIStatusError && [401, 403].includes(error.statusCode)
  );
}

function limitReached({ reason }: Allowance) {
  return reason ?? "The usage limit is reached, so I can't answer right now.";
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
