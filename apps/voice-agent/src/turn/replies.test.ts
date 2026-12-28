import { setTimeout as sleep } from "node:timers/promises";
import { initializeLogger, voice } from "@livekit/agents";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Reply } from "../page-agent.js";
import type { CutOff } from "./replies.js";
import { createFakeSession } from "../../test/fake-session.js";
import { INTERRUPTION, Replies } from "./replies.js";

const ANSWER =
  "The menu is one icon now, on every page of the shop. The three links are behind it. Everything else keeps its place. Do you want me to send it?";
const LOOKING = "Let me look at the menu of the shop first.";
const FOOTER = "The footer stays as it is.";
const FIRST_WORDS = 8;
const SOON = { timeout: 5_000 };

type Turn = (reply: Reply, signal: AbortSignal) => Promise<void> | void;

let close: () => Promise<unknown>;

beforeAll(() => {
  initializeLogger({ pretty: false, level: "silent" });
  vi.setConfig({ testTimeout: 20_000 });
});

afterEach(() => close());

/** A conversation whose replies are the given turns, one after the other. */
async function converse(...turns: Turn[]) {
  const fake = createFakeSession(INTERRUPTION);
  const { session, speaker } = fake;
  close = () => session.close();
  const onAnswered = vi.fn<() => void>();
  const replies = new Replies(session, onAnswered);
  /** What each turn is told of the replies before it. */
  const told: CutOff[][] = [];
  await fake.start({
    completeTurn: (text) => text,
    think: async (_, reply, signal) => {
      const turn = turns.shift();
      const say = replies.takeDown(reply.say);
      await replies.settled();
      told.push(replies.takeCutOffs());
      await turn?.({ ...reply, say }, signal);
    },
  });
  const logged: { text: string; isCutOff: boolean }[] = [];
  const { ConversationItemAdded } = voice.AgentSessionEventTypes;
  session.on(ConversationItemAdded, ({ item }) => {
    if (item.type !== "message" || item.role !== "assistant") return;
    const text = item.textContent?.trim() ?? "";
    logged.push({ text, isCutOff: item.interrupted });
  });
  const untilHeard = (words: number) =>
    vi.waitFor(() => {
      const heard = speaker.heard.join(" ").split(" ");
      expect(heard.length).toBeGreaterThan(words);
    }, SOON);
  return {
    ...fake,
    replies,
    onAnswered,
    told,
    logged,
    untilHeard,
    untilOver: async () => {
      do {
        await vi.waitFor(() => {
          expect(session.agentState).toBe("listening");
        }, SOON);
        await sleep(50);
      } while (session.agentState !== "listening");
      return speaker.heard;
    },
  };
}

const answers: Turn = ({ say }) => {
  say(ANSWER);
};

describe("something that has to wait for the reply", () => {
  it("leaves the reply that is spoken alone", async () => {
    const { session, replies, logged, onAnswered, untilHeard, untilOver } =
      await converse(answers);
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    replies.whenOver(() => {
      session.say("Sent.");
    });
    expect(await untilOver()).toEqual([ANSWER, "Sent."]);
    expect(logged).toEqual([
      { text: ANSWER, isCutOff: false },
      { text: "Sent.", isCutOff: false },
    ]);
    expect(onAnswered).toHaveBeenCalledOnce();
  });

  it("leaves the model to its work", async () => {
    const working = Promise.withResolvers<undefined>();
    const { session, replies, untilHeard, untilOver } = await converse(
      async ({ say, flush }, signal) => {
        say(LOOKING);
        flush();
        await working.promise;
        expect(signal.aborted).toBe(false);
        say(ANSWER);
      },
    );
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    replies.whenOver(() => {
      session.say("Sent.");
    });
    await sleep(200);
    working.resolve(undefined);
    await untilHeard(FIRST_WORDS * 2);
    expect(await untilOver()).toEqual([LOOKING, ANSWER, "Sent."]);
  });

  it("happens at once in silence", async () => {
    const { session, replies, untilHeard, untilOver } = await converse(answers);
    const act = vi.fn<() => void>();
    replies.whenOver(act);
    expect(act).toHaveBeenCalledOnce();
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    await untilOver();
    replies.whenOver(act);
    expect(act).toHaveBeenCalledTimes(2);
  });

  it("happens once, however often it was asked for", async () => {
    const { session, replies, untilHeard, untilOver } = await converse(answers);
    const [first, last] = [vi.fn<() => void>(), vi.fn<() => void>()];
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    replies.whenOver(first);
    replies.whenOver(last);
    await untilOver();
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledOnce();
  });

  it("does not happen once the User cut the reply off", async () => {
    const { session, replies, untilHeard, untilOver } = await converse(answers);
    const act = vi.fn<() => void>();
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    replies.whenOver(act);
    await replies.stop();
    await untilOver();
    expect(act).not.toHaveBeenCalled();
  });
});

describe("a reply the User cuts off", () => {
  it("is silent at once, and logged as far as it was heard", async () => {
    const { session, speaker, replies, logged, onAnswered, untilHeard } =
      await converse(answers);
    session.generateReply({ userInput: "Use an icon." });
    await untilHeard(FIRST_WORDS);
    const stopped = replies.stop();
    const [heard = ""] = speaker.heard;
    await stopped;
    await sleep(200);
    expect(speaker.heard).toEqual([heard]);
    expect(ANSWER.startsWith(heard)).toBe(true);
    expect(heard.length).toBeLessThan(ANSWER.length);
    expect(logged).toEqual([{ text: heard, isCutOff: true }]);
    expect(replies.takeCutOffs()).toEqual([{ written: ANSWER, heard }]);
    expect(replies.takeCutOffs()).toEqual([]);
    expect(onAnswered).not.toHaveBeenCalled();
  });

  it("is known to the next one, which starts at the same moment", async () => {
    const talk = await converse(answers, ({ say }) => {
      say(FOOTER);
    });
    talk.session.generateReply({ userInput: "Use an icon." });
    await talk.untilHeard(FIRST_WORDS);
    talk.startSpeaking();
    talk.hear("Wait, what about the footer?", { isFinal: true });
    talk.stopSpeaking();
    await vi.waitFor(() => {
      expect(talk.told).toHaveLength(2);
    }, SOON);
    const heard = talk.logged[0]?.text;
    expect(talk.told[1]).toEqual([{ written: ANSWER, heard }]);
    expect(await talk.untilOver()).toEqual([heard, FOOTER]);
  });
});

describe("the User's voice", () => {
  it("holds the reply until its last words are there", async () => {
    const talk = await converse(answers, ({ say }) => {
      say(FOOTER);
    });
    talk.session.generateReply({ userInput: "Use an icon." });
    await talk.untilHeard(FIRST_WORDS);
    talk.startSpeaking();
    talk.hear("Wait, what about", { isFinal: false });
    await sleep(100);
    talk.stopSpeaking();
    await sleep(50);
    const heard = talk.speaker.heard;
    // The recogniser can take this long to be sure of the last words.
    await sleep(2_300);
    expect(talk.speaker.heard).toEqual(heard);
    talk.hear("Wait, what about the footer?", { isFinal: true });
    await vi.waitFor(() => {
      expect(talk.told).toHaveLength(2);
    }, SOON);
    expect(await talk.untilOver()).toEqual([...heard, FOOTER]);
  });

  it("does not stop a reply with one word", async () => {
    const talk = await converse(answers);
    talk.session.generateReply({ userInput: "Use an icon." });
    await talk.untilHeard(FIRST_WORDS);
    talk.startSpeaking();
    talk.hear("Okay.", { isFinal: true });
    talk.stopSpeaking();
    expect(await talk.untilOver()).toEqual([ANSWER]);
  });

  it("does not stop the model's work with a word now and then", async () => {
    const { talk, finish } = await work();
    vi.useFakeTimers({ toFake: ["Date"] });
    await sayOkay(talk);
    vi.setSystemTime(Date.now() + 10_000);
    await sayOkay(talk);
    vi.useRealTimers();
    finish();
    await talk.untilHeard(FIRST_WORDS);
    expect(await talk.untilOver()).toEqual([ANSWER]);
    expect(talk.told).toHaveLength(1);
  });

  it("counts two words that belong together", async () => {
    const { talk } = await work();
    await sayOkay(talk);
    await sayOkay(talk);
    await vi.waitFor(() => {
      expect(talk.told).toHaveLength(2);
    }, SOON);
  });

  it("can still stop a reply after a single word", async () => {
    const { talk } = await work();
    await sayOkay(talk);
    talk.startSpeaking();
    talk.hear("Wait, not the", { isFinal: false });
    talk.hear("Wait, not the menu.", { isFinal: true });
    talk.stopSpeaking();
    await vi.waitFor(() => {
      expect(talk.told).toHaveLength(2);
    }, SOON);
  });

  it("leaves the Stop button working after a single word", async () => {
    const talk = await converse(answers);
    talk.session.generateReply({ userInput: "Use an icon." });
    await talk.untilHeard(FIRST_WORDS);
    talk.hear("Okay.", { isFinal: true });
    await sleep(20);
    await talk.replies.stop();
    expect(talk.logged).toEqual([
      { text: talk.speaker.heard[0], isCutOff: true },
    ]);
  });
});

/** A model that is busy, and has not said anything yet. */
async function work() {
  const working = Promise.withResolvers<undefined>();
  const talk = await converse(async ({ say }) => {
    await working.promise;
    say(ANSWER);
  });
  talk.session.generateReply({ userInput: "Use an icon." });
  await sleep(50);
  return {
    talk,
    finish: () => {
      working.resolve(undefined);
    },
  };
}

/** The word is final before the voice detector noticed the silence. */
async function sayOkay({
  startSpeaking,
  hear,
  stopSpeaking,
}: Awaited<ReturnType<typeof converse>>) {
  startSpeaking();
  await sleep(50);
  hear("Okay.", { isFinal: true });
  await sleep(50);
  stopSpeaking();
  await sleep(150);
}
