import {
  APIConnectionError,
  APIStatusError,
  initializeLogger,
  stt,
} from "@livekit/agents";
import { AudioFrame } from "@livekit/rtc-node";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { MeteredStt } from "./metered-stt.js";

beforeAll(() => {
  initializeLogger({ pretty: false, level: "silent" });
});

/** Counts the loud frames as words, and ends the sentence on silence. */
class FakeConnection extends stt.SpeechStream {
  label = "fake";
  readonly agentText: string[] = [];

  constructor(
    private readonly owner: FakeRecogniser,
    private readonly refusal: Error | null,
  ) {
    super(owner, undefined, { maxRetry: 0, retryIntervalMs: 0, timeoutMs: 0 });
  }

  get isOpen() {
    return !this.closed;
  }

  pushAgentText(text: string) {
    this.agentText.push(text);
  }

  protected async run() {
    if (this.refusal) throw this.refusal;
    const { INTERIM_TRANSCRIPT, FINAL_TRANSCRIPT } = stt.SpeechEventType;
    let words = 0;
    for await (const frame of this.input) {
      if (frame === stt.SpeechStream.FLUSH_SENTINEL) continue;
      const isLoud = frame.data.some((sample) => sample !== 0);
      if (isLoud) {
        this.queue.put(transcript(INTERIM_TRANSCRIPT, ++words));
      } else if (this.owner.endsSentences) {
        this.queue.put(transcript(FINAL_TRANSCRIPT, words));
      }
    }
  }
}

class FakeRecogniser extends stt.STT {
  label = "fake";
  refusal: Error | null = null;
  endsSentences = true;
  readonly connections: FakeConnection[] = [];

  constructor() {
    super({ streaming: true, interimResults: true });
  }

  protected _recognize(): Promise<stt.SpeechEvent> {
    throw new Error("Not used.");
  }

  stream() {
    const connection = new FakeConnection(this, this.refusal);
    this.connections.push(connection);
    return connection;
  }
}

class FakeMicrophone {
  isLive = true;
  readonly #listeners = new Set<() => void>();

  onChange(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  turn(isLive: boolean) {
    this.isLive = isLive;
    for (const listener of this.#listeners) listener();
  }
}

const transcript = (
  type: stt.SpeechEventType,
  words: number,
): stt.SpeechEvent => ({
  type,
  alternatives: [
    {
      language: "en" as stt.SpeechData["language"],
      text: `${words} words`,
      startTime: 0,
      endTime: 0,
      confidence: 1,
    },
  ],
});

async function nextFinal(stream: stt.SpeechStream) {
  for await (const { type, alternatives } of stream) {
    if (type === stt.SpeechEventType.FINAL_TRANSCRIPT) {
      return alternatives?.[0].text;
    }
  }
  return undefined;
}

const loudFrame = () =>
  new AudioFrame(new Int16Array(160).fill(1_000), 16_000, 1, 160);

const settle = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

describe("MeteredStt", () => {
  let recogniser: FakeRecogniser;
  let microphone: FakeMicrophone;
  let onFailure: ReturnType<typeof vi.fn<(error: Error) => void>>;
  let metered: MeteredStt;
  let stream: stt.SpeechStream;

  const speak = async () => {
    stream.pushFrame(loudFrame());
    await settle();
  };

  beforeEach(() => {
    recogniser = new FakeRecogniser();
    microphone = new FakeMicrophone();
    onFailure = vi.fn();
    metered = new MeteredStt(recogniser, { microphone, onFailure });
    stream = metered.stream();
    return () => {
      stream.close();
    };
  });

  it("connects when there is sound, not before", async () => {
    await settle();
    expect(recogniser.connections).toHaveLength(0);
    await speak();
    await speak();
    expect(recogniser.connections).toHaveLength(1);
  });

  it("passes words on before the sentence is over", async () => {
    await speak();
    const { value } = await stream.next();
    expect(value).toMatchObject({
      type: stt.SpeechEventType.INTERIM_TRANSCRIPT,
      alternatives: [{ text: "1 words" }],
    });
    expect(metered.capabilities.interimResults).toBe(true);
  });

  describe("with the microphone turned off", () => {
    it("brings the last words back, then disconnects at once", async () => {
      await speak();
      await speak();
      microphone.turn(false);
      expect(await nextFinal(stream)).toBe("2 words");
      await settle();
      expect(recogniser.connections[0]?.isOpen).toBe(false);
    });

    it("disconnects though the last words never come", async () => {
      recogniser.endsSentences = false;
      await speak();
      microphone.turn(false);
      await settle(1_050);
      expect(recogniser.connections[0]?.isOpen).toBe(false);
    });

    it("keeps what was heard of an unfinished sentence", async () => {
      recogniser.endsSentences = false;
      await speak();
      await speak();
      microphone.turn(false);
      expect(await nextFinal(stream)).toBe("2 words");
    });

    it("has no connection open, and opens none", async () => {
      await speak();
      microphone.turn(false);
      await settle();
      metered.pushAgentText("Should I send it?");
      await speak();
      await speak();
      expect(recogniser.connections).toHaveLength(1);
      expect(recogniser.connections[0]?.isOpen).toBe(false);
      expect(recogniser.connections[0]?.agentText).toEqual([]);

      microphone.turn(true);
      await speak();
      expect(recogniser.connections).toHaveLength(2);
    });

    it("does not open a dropped connection again", async () => {
      recogniser.refusal = new APIConnectionError({ message: "Dropped." });
      await speak();
      const { length } = recogniser.connections;
      microphone.turn(false);
      await speak();
      await speak();
      expect(recogniser.connections).toHaveLength(length);
      expect(onFailure).not.toHaveBeenCalled();
    });
  });

  it("disconnects when the conversation ends", async () => {
    await speak();
    stream.close();
    await settle();
    expect(recogniser.connections[0]?.isOpen).toBe(false);
  });

  it("tells the assistant's words to the open connection only", async () => {
    metered.pushAgentText("Not connected yet.");
    await speak();
    metered.pushAgentText("Should I send it?");
    expect(recogniser.connections[0]?.agentText).toEqual(["Should I send it?"]);
  });

  it("opens a dropped connection again before it calls it a failure", async () => {
    recogniser.refusal = new APIConnectionError({ message: "Dropped." });
    await speak();
    recogniser.refusal = null;
    await speak();
    expect(recogniser.connections).toHaveLength(2);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("reports a refusal once, until it works again", async () => {
    const refusal = new APIStatusError({
      message: "No credit.",
      options: { statusCode: 402 },
    });
    const turnOffAndOn = () => {
      microphone.turn(false);
      microphone.turn(true);
    };
    recogniser.refusal = refusal;
    await speak();
    await speak();
    expect(recogniser.connections).toHaveLength(1);
    expect(onFailure).toHaveBeenCalledExactlyOnceWith(refusal);

    turnOffAndOn();
    await speak();
    expect(recogniser.connections).toHaveLength(2);
    expect(onFailure).toHaveBeenCalledOnce();

    recogniser.refusal = null;
    turnOffAndOn();
    await speak();
    turnOffAndOn();
    recogniser.refusal = refusal;
    await speak();
    expect(onFailure).toHaveBeenCalledTimes(2);
  });
});
