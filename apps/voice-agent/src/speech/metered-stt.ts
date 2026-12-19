import type { APIConnectOptions } from "@livekit/agents";
import {
  APIError,
  DEFAULT_API_CONNECT_OPTIONS,
  log,
  stt,
} from "@livekit/agents";
import { AudioFrame } from "@livekit/rtc-node";

import type { OnSpokenText } from "./spoken-text.js";
import { STT_SAMPLE_RATE } from "./model-messages.js";

/** A dropped connection is opened again this often before it is a failure. */
const RECONNECTS = 3;
const RECONNECT_MS = 1_000;
const RETRY_MS = 30_000;
/** A connection that lasted this long worked, so its end is a new problem. */
const PROVEN_MS = 10_000;
/** The longest wait for the last words once the microphone is off. */
const LAST_WORDS_MS = 1_000;
/** Without a word in this time, there was none. */
const NO_WORDS_MS = 500;

export type Listening = {
  microphone: {
    readonly isLive: boolean;
    /** Returns what stops it. */
    onChange: (listener: () => void) => () => void;
  };
  /** Once, until it works again. */
  onFailure: (error: Error) => void;
};

type StreamOptions = { connOptions?: APIConnectOptions };

type Connection = stt.SpeechStream & { pushAgentText?: OnSpokenText };

type Recogniser = stt.STT & {
  stream: (options?: StreamOptions) => Connection;
};

/**
 * A streaming recogniser that is billed for as long as it is connected. It is
 * connected only while the User's microphone is live: turned off, no connection
 * is kept or opened, not even for a retry. When it fails, the session goes on
 * without it, where LiveKit would end the whole conversation.
 */
export class MeteredStt extends stt.STT {
  label = "specify.MeteredStt";
  readonly #recogniser: Recogniser;
  readonly #listening: Listening;
  #stream: MeteredStream | null = null;

  constructor(recogniser: Recogniser, listening: Listening) {
    super(recogniser.capabilities);
    this.#recogniser = recogniser;
    this.#listening = listening;
    // An "error" event nobody listens to is thrown. `#relay` handles it.
    recogniser.on("error", () => undefined);
  }

  override get model() {
    return this.#recogniser.model;
  }

  override get provider() {
    return this.#recogniser.provider;
  }

  protected _recognize(): Promise<stt.SpeechEvent> {
    throw new Error("MeteredStt works on a stream only.");
  }

  stream(options?: StreamOptions): stt.SpeechStream {
    this.#stream = new MeteredStream(
      this,
      this.#recogniser,
      this.#listening,
      options?.connOptions,
    );
    return this.#stream;
  }

  /** What the assistant says, for a recogniser that takes it. */
  readonly pushAgentText: OnSpokenText = (...spoken) => {
    this.#stream?.pushAgentText(...spoken);
  };
}

class MeteredStream extends stt.SpeechStream {
  label = "specify.MeteredStream";
  readonly #recogniser: Recogniser;
  readonly #listening: Listening;
  readonly #connOptions: APIConnectOptions;
  readonly #createdAt = Date.now();
  #connection: Connection | null = null;
  /** The words each has brought that are not final yet. */
  readonly #unfinished = new Map<Connection, stt.SpeechEvent>();
  #retryAt = 0;
  #failures = 0;
  #isReported = false;

  constructor(
    owner: stt.STT,
    recogniser: Recogniser,
    listening: Listening,
    connOptions: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS,
  ) {
    super(owner, undefined, connOptions);
    this.#recogniser = recogniser;
    this.#listening = listening;
    // LiveKit's own retries would go on after the microphone was turned off.
    this.#connOptions = { ...connOptions, maxRetry: 0 };
  }

  protected async run() {
    const { microphone } = this.#listening;
    const unfollow = microphone.onChange(() => {
      if (microphone.isLive) return;
      this.#disconnect();
      // Turning the microphone off and on again is how people retry.
      this.#retryAt = 0;
    });
    try {
      for await (const frame of this.input) {
        if (frame === stt.SpeechStream.FLUSH_SENTINEL) continue;
        if (microphone.isLive) this.#connect()?.pushFrame(frame);
      }
    } finally {
      unfollow();
      const connection = this.#connection;
      this.#connection = null;
      connection?.close();
    }
  }

  pushAgentText(...spoken: Parameters<OnSpokenText>) {
    this.#connection?.pushAgentText?.(...spoken);
  }

  #connect() {
    if (this.#connection || Date.now() < this.#retryAt) return this.#connection;
    const connection = this.#recogniser.stream({
      connOptions: this.#connOptions,
    });
    connection.startTimeOffset =
      this.startTimeOffset + (Date.now() - this.#createdAt) / 1000;
    this.#connection = connection;
    log().debug("Connecting to the speech recogniser.");
    void this.#relay(connection);
    return connection;
  }

  #disconnect() {
    const connection = this.#connection;
    if (!connection) return;
    this.#connection = null;
    // Silence ends a sentence, and a microphone that is off sends none. Ending
    // the input does nothing: the plugin sends a frame that Soniox ignores.
    connection.pushFrame(
      AudioFrame.create(
        STT_SAMPLE_RATE,
        1,
        (STT_SAMPLE_RATE * LAST_WORDS_MS) / 1000,
      ),
    );
    setTimeout(() => {
      if (!this.#unfinished.has(connection)) connection.close();
    }, NO_WORDS_MS).unref();
    setTimeout(() => {
      this.#giveUpOnRest(connection);
    }, LAST_WORDS_MS).unref();
  }

  /** Someone who turns the microphone off halfway still said the first half. */
  #giveUpOnRest(connection: Connection) {
    connection.close();
    const words = this.#unfinished.get(connection);
    this.#unfinished.delete(connection);
    if (!words || this.queue.closed) return;
    this.queue.put({ ...words, type: stt.SpeechEventType.FINAL_TRANSCRIPT });
  }

  async #relay(connection: Connection) {
    const openedAt = Date.now();
    for await (const event of connection) {
      if (!this.queue.closed) this.queue.put(event);
      if (!event.alternatives) continue;
      this.#works();
      if (event.type !== stt.SpeechEventType.FINAL_TRANSCRIPT) {
        this.#unfinished.set(connection, event);
        continue;
      }
      this.#unfinished.delete(connection);
      if (connection !== this.#connection) connection.close();
    }
    const connectedMs = Date.now() - openedAt;
    log().debug({ connectedMs }, "Disconnected from the speech recogniser.");
    if (this.#connection !== connection) return;
    this.#connection = null;
    if (connectedMs > PROVEN_MS) this.#works();
    if (connection.terminalError) this.#failed(connection.terminalError);
  }

  #works() {
    this.#failures = 0;
    this.#isReported = false;
  }

  #failed(error: Error) {
    this.#failures += 1;
    const isPassing = error instanceof APIError && error.retryable;
    if (isPassing && this.#failures <= RECONNECTS) {
      this.#retryAt = Date.now() + (this.#failures - 1) * RECONNECT_MS;
      return;
    }
    this.#retryAt = Date.now() + RETRY_MS;
    if (this.#isReported) return;
    this.#isReported = true;
    this.#listening.onFailure(error);
  }
}
