import { setTimeout as sleep } from "node:timers/promises";
import {
  normalizeLanguage,
  stt,
  tokenize,
  tts,
  VAD,
  voice,
  VADEventType,
  VADStream,
} from "@livekit/agents";

import { PageAgent, UnusedLlm } from "../src/page-agent.js";
import { LocalTts } from "../src/speech/local-tts.js";
import { TTS_SAMPLE_RATE } from "../src/speech/model-messages.js";
import { followSpokenText } from "../src/speech/spoken-text.js";

/** The sound of one word: a frame, which is played much faster than real. */
const WORD_SAMPLES = TTS_SAMPLE_RATE / 10;
const WORD_MS = 15;

type AgentParts = ConstructorParameters<typeof PageAgent>[0];
type Interruption = NonNullable<
  NonNullable<
    ConstructorParameters<typeof voice.AgentSession>[0]
  >["turnHandling"]
>["interruption"];

/** LiveKit's own session, with ears, a voice and a speaker that need no room. */
export function createFakeSession(interruption: Interruption) {
  const ears = new FakeStt();
  const vad = new FakeVad();
  const speaker = new FakeSpeaker();
  const session = new voice.AgentSession({
    stt: ears,
    vad,
    tts: new tts.StreamAdapter(
      new LocalTts(
        ({ text }) => Promise.resolve({ pcm: silence(countWords(text)) }),
        "fake",
      ),
      new tokenize.blingfire.SentenceTokenizer({
        retainFormat: true,
        minSentenceLength: 5,
      }),
    ),
    llm: new UnusedLlm(),
    turnHandling: {
      turnDetection: "vad",
      endpointing: { minDelay: 50, maxDelay: 50 },
      interruption,
      preemptiveGeneration: { enabled: false },
    },
    aecWarmupDuration: null,
    userAwayTimeout: null,
  });
  session.output.audio = speaker;
  return {
    session,
    speaker,
    start: (parts: AgentParts) =>
      session.start({ agent: new PageAgent(parts) }),
    /** The voice detector noticed that the User began, or stopped, to speak. */
    startSpeaking: () => {
      vad.startOfSpeech();
    },
    stopSpeaking: () => {
      vad.endOfSpeech();
    },
    /** The recogniser has words. */
    hear: (text: string, { isFinal }: { isFinal: boolean }) => {
      ears.hear(text, isFinal);
    },
  };
}

function countWords(text: string) {
  return text.trim().split(/\s+/).length;
}

function silence(words: number) {
  return Buffer.alloc(words * WORD_SAMPLES * 2).toString("base64");
}

/** Plays what it gets, and knows which words were heard. */
class FakeSpeaker extends voice.AudioOutput {
  readonly #finished: string[] = [];
  #playing = "";
  #isPaused = false;

  constructor() {
    super(TTS_SAMPLE_RATE, undefined, { pause: true });
    followSpokenText(this, (text) => {
      this.#playing += text;
    });
  }

  /** Each stretch of speech, as far as it was played. */
  get heard() {
    return [...this.#finished, this.#playing]
      .map((text) => text.trim())
      .filter((text) => text !== "");
  }

  override async captureFrame(
    frame: Parameters<voice.AudioOutput["captureFrame"]>[0],
  ) {
    const isFirst = this.pendingPlayoutSegments === 0;
    await super.captureFrame(frame);
    if (isFirst) this.onPlaybackStarted(Date.now());
    do await sleep(WORD_MS);
    while (this.#isPaused);
  }

  override flush() {
    super.flush();
    this.#finish(false);
  }

  clearBuffer() {
    this.#isPaused = false;
    super.flush();
    this.#finish(true);
  }

  override pause() {
    this.#isPaused = true;
  }

  override resume() {
    this.#isPaused = false;
  }

  #finish(interrupted: boolean) {
    if (this.pendingPlayoutSegments === 0) return;
    const synchronizedTranscript = this.#playing;
    this.#finished.push(synchronizedTranscript);
    this.#playing = "";
    this.onPlaybackFinished({
      playbackPosition: countWords(synchronizedTranscript),
      interrupted,
      synchronizedTranscript,
    });
  }
}

class FakeStt extends stt.STT {
  label = "fake";
  #stream: FakeSttStream | null = null;

  constructor() {
    super({ streaming: true, interimResults: true });
  }

  protected _recognize(): Promise<stt.SpeechEvent> {
    throw new Error("Not used.");
  }

  stream() {
    this.#stream = new FakeSttStream(this);
    return this.#stream;
  }

  hear(text: string, isFinal: boolean) {
    this.#stream?.hear(text, isFinal);
  }
}

class FakeSttStream extends stt.SpeechStream {
  label = "fake";

  protected async run() {
    for await (const _ of this.input);
  }

  hear(text: string, isFinal: boolean) {
    const { FINAL_TRANSCRIPT, INTERIM_TRANSCRIPT } = stt.SpeechEventType;
    this.queue.put({
      type: isFinal ? FINAL_TRANSCRIPT : INTERIM_TRANSCRIPT,
      alternatives: [
        {
          language: normalizeLanguage("en"),
          text,
          startTime: 0,
          endTime: 0,
          confidence: 1,
        },
      ],
    });
  }
}

class FakeVad extends VAD {
  label = "fake";
  #stream: FakeVadStream | null = null;
  #speech: NodeJS.Timeout | undefined;

  constructor() {
    super({ updateInterval: 32 });
  }

  stream() {
    this.#stream = new FakeVadStream(this);
    return this.#stream;
  }

  startOfSpeech() {
    this.#stream?.report(VADEventType.START_OF_SPEECH);
    this.#speech = setInterval(() => {
      this.#stream?.report(VADEventType.INFERENCE_DONE);
    }, 20);
  }

  endOfSpeech() {
    clearInterval(this.#speech);
    this.#stream?.report(VADEventType.END_OF_SPEECH);
  }
}

class FakeVadStream extends VADStream {
  report(type: VADEventType) {
    this.sendVADEvent({
      type,
      samplesIndex: 0,
      timestamp: Date.now(),
      speechDuration: 1_000,
      silenceDuration: 0,
      frames: [],
      probability: 1,
      inferenceDuration: 0,
      speaking: type !== VADEventType.END_OF_SPEECH,
      rawAccumulatedSilence: 0,
      rawAccumulatedSpeech: 1_000,
    });
  }
}
