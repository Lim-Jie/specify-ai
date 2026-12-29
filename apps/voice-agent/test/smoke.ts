/**
 * Talks to the real agent with a real voice. It needs the LiveKit dev server,
 * macOS `say`, `ffmpeg`, a recogniser (`STT_PROVIDER`) and a Claude login, and it
 * uses the subscription: about a dozen turns for all scenarios. Only `provider`
 * needs none of these: its model is a fake one, and without a recogniser it types.
 *
 *   pnpm smoke                      all scenarios
 *   pnpm smoke comment rejoin       only these
 *   pnpm smoke provider             a whole talk without any account
 *   pnpm smoke --built=dist         a build instead of the source
 *
 * It runs beside a real agent on the same LiveKit server, under its own name.
 */
import type { ChildProcess } from "node:child_process";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { AGENT_RPC, USER_ABSENCE_TIMEOUT_MS } from "@workspace/voice-protocol";

import { readConfig } from "../src/config.js";
import { FakeBrowser, SMOKE_AGENT_NAME } from "./fake-browser.js";
import { FakeModelServer } from "./fake-model-server.js";
import { FakePage } from "./fake-page.js";
import { FakeWebServer } from "./fake-web-server.js";

const WEB_PORT = 3199;
const AGENT_PORT = 3198;
const MODEL_PORT = 3197;
/** The assistant pauses between sentences and while a tool runs. */
const QUIET_MS = 2_500;

const { livekit, web: webConfig, stt } = readConfig();
const web = new FakeWebServer(webConfig.secret);

type Conversation = ReturnType<FakeWebServer["add"]>;

function check(what: string, passed: boolean, detail?: unknown) {
  console.info(`  ${passed ? "PASS" : "FAIL"} ${what}`, detail ?? "");
  if (!passed) process.exitCode = 1;
}

async function until<T>(
  what: string,
  read: () => T | undefined | null | false,
  timeoutMs = 45_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Waited ${timeoutMs} ms for: ${what}`);
}

/** Waits for the answer to start, then for it to be over. */
async function answerAfter(browser: FakeBrowser, since: number) {
  const first = await until("an audible answer", () =>
    browser.heardAfter(since),
  );
  await until(
    "the end of the answer",
    () =>
      browser.agentState === "listening" &&
      Date.now() - browser.lastHeard() > QUIET_MS,
    90_000,
  );
  return first - since;
}

function transcript({ messages }: Conversation, from = 0) {
  return messages
    .slice(from)
    .map(({ role, text, interrupted }) => {
      return `    ${role}${interrupted ? " (cut off)" : ""}: ${text}`;
    })
    .join("\n");
}

async function speakAndWait(browser: FakeBrowser, text: string) {
  const ended = await browser.microphone.say(text);
  const latency = await answerAfter(browser, ended);
  console.info(`  ${latency} ms from the end of "${text}" to the first audio`);
}

async function typeAndWait(browser: FakeBrowser, text: string) {
  const sent = Date.now();
  await browser.type(text);
  const latency = await answerAfter(browser, sent);
  console.info(`  ${latency} ms from typing "${text}" to the first audio`);
}

async function join(id: string, page: FakePage) {
  const started = Date.now();
  const browser = await FakeBrowser.open(livekit, id, page);
  const latency = await answerAfter(browser, started);
  console.info(`  ${latency} ms from joining to the greeting`);
  return browser;
}

const scenarios = {
  async comment() {
    const id = randomUUID();
    const conversation = web.add(id);
    const page = new FakePage();
    const browser = await join(id, page);
    await typeAndWait(browser, "Which links are in the header?");
    const reply = conversation.messages.findLast((m) => m.role === "assistant");
    check("a typed message is answered", /about/i.test(reply?.text ?? ""));

    await speakAndWait(
      browser,
      "The navbar should have an icon on the right instead of text.",
    );
    if (!page.draftId) {
      await speakAndWait(browser, "One menu icon for all three links, please.");
    }
    check("the request becomes a draft", page.draftId !== null);
    check("nothing is sent before a yes", page.saved.length === 0);
    await speakAndWait(browser, "Yes, send it.");
    check("a yes sends it", page.saved.length === 1, page.saved[0]);

    await typeAndWait(browser, "The About link should say Our story.");
    const draftId = await until("a second draft", () => page.draftId);
    const before = conversation.messages.length;
    const answer = await browser.call(AGENT_RPC.draftDecision.method, {
      draftId,
      decision: "saved",
      feedbackId: "from-the-popup",
    });
    check("the popup's button is accepted", true, JSON.stringify(answer));
    const after = () => conversation.messages.slice(before);
    await until("the word that it was sent", () =>
      after().some((m) => m.text === "Sent."),
    );
    check(
      "the reply about the draft is finished first",
      !after().some((m) => m.interrupted),
    );
    console.info(transcript(conversation));
    console.info("  usage:", JSON.stringify(conversation.usage, null, 1));

    await browser.call(AGENT_RPC.end.method, {});
    await until("the end", () => conversation.ended.length > 0, 10_000);
    check(
      "ending is reported",
      conversation.ended.join() === "user_ended",
      conversation.ended,
    );
    await browser.close();
  },

  async suggest() {
    const id = randomUUID();
    const conversation = web.add(id);
    const page = new FakePage();
    const browser = await join(id, page);
    await speakAndWait(browser, "Make the shop now button dark green.");
    check("the change is on show", page.shown.length > 0, page.shown);
    check("it is drafted with it", page.draftId !== null);
    check("nothing is sent before a yes", page.saved.length === 0);

    const first = page.draftId;
    await speakAndWait(browser, "Make it rounder too, please.");
    check("a second change joins the first", page.shown.length > 1, page.shown);
    check("it is drafted again", ![null, first].includes(page.draftId));

    await typeAndWait(browser, "Open the About page.");
    check(
      "the unsent change is not left behind",
      page.shown.length > 0,
      conversation.messages.at(-1)?.text,
    );
    await typeAndWait(browser, "Okay, send it first.");
    check("a yes sends all as one", page.saved.length === 1, page.saved);
    console.info(transcript(conversation));
    console.info("  usage:", JSON.stringify(conversation.usage, null, 1));
    await browser.call(AGENT_RPC.end.method, {});
    await browser.close();
  },

  async interrupt() {
    const id = randomUUID();
    const conversation = web.add(id);
    const browser = await join(id, new FakePage());
    const long = "Describe every part of this page in six long sentences.";
    const sent = Date.now();
    await browser.type(long);
    const first = await until("the long answer", () =>
      browser.heardAfter(sent),
    );
    // LiveKit ignores the microphone for the first seconds of an answer, while
    // echo cancellation settles.
    await until("four seconds of it", () => Date.now() - first > 4_000);
    const speaking = browser.microphone.say(
      "Wait, stop. Which city do they make lamps in?",
    );
    // After `say`, which first takes its time to make the voice.
    const spokeAt = Date.now();
    const ended = await speaking;
    const cut = await until("the cut off message", () =>
      conversation.messages.find((message) => message.interrupted),
    );
    check(
      "speaking over it cuts it off",
      true,
      `${browser.lastHeard() - spokeAt} ms after the first word: ${cut.text}`,
    );
    const latency = await answerAfter(browser, ended);
    console.info(`  ${latency} ms from the end of the question to its answer`);
    const reply = conversation.messages.findLast((m) => m.role === "assistant");
    check("the next question is answered", !reply?.interrupted, reply?.text);

    const again = Date.now();
    await browser.type(long);
    await until("the long answer", () => browser.heardAfter(again));
    await browser.call(AGENT_RPC.interrupt.method, {});
    const stopped = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    check(
      "the stop button silences it",
      browser.lastHeard() - stopped < 700,
      `${browser.lastHeard() - stopped} ms`,
    );
    await typeAndWait(browser, "Thanks. Say just the word ready.");
    check(
      "it still answers after that",
      /ready/i.test(conversation.messages.at(-1)?.text ?? ""),
    );
    console.info(transcript(conversation));
    await browser.call(AGENT_RPC.end.method, {});
    await browser.close();
  },

  async rejoin() {
    const id = randomUUID();
    const conversation = web.add(id);
    const page = new FakePage();
    const first = await join(id, page);
    await typeAndWait(first, "Remember the number forty two. Just say okay.");
    const agent = first.agent?.identity;
    await first.close();
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    const second = await FakeBrowser.open(livekit, id, page);
    await until("the agent", () => second.agentState, 10_000);
    check("the same agent is still there", second.agent?.identity === agent);
    await typeAndWait(second, "Which number was it?");
    check(
      "text works after a reload",
      /42|forty/i.test(conversation.messages.at(-1)?.text ?? ""),
    );
    await speakAndWait(second, "What is the first heading on this page?");
    check(
      "the microphone works after a reload",
      /desk/i.test(conversation.messages.at(-1)?.text ?? ""),
    );
    await second.close();
    const left = Date.now();
    await until(
      "the agent to give up",
      () => conversation.ended.length > 0,
      120_000,
    );
    const waited = Date.now() - left;
    check(
      "leaving for good is reported",
      conversation.ended.join() === "user_left",
    );
    check(
      "the agent waited the whole time given",
      waited > USER_ABSENCE_TIMEOUT_MS - 1_000,
      `${waited} ms`,
    );

    const resumed = await join(id, page);
    await typeAndWait(resumed, "Which number was it again?");
    check(
      "a later visit resumes the Claude session",
      /42|forty/i.test(conversation.messages.at(-1)?.text ?? ""),
    );
    console.info(transcript(conversation));
    console.info("  usage:", JSON.stringify(conversation.usage, null, 1));
    await resumed.call(AGENT_RPC.end.method, {});
    await resumed.close();
  },

  async limit() {
    const id = randomUUID();
    const reason = "Today's limit is reached. It resets at midnight.";
    const conversation = web.add(id, {
      allowance: { allowed: false, reason },
      claudeSessionId: "11111111-2222-4333-8444-555555555555",
    });
    const browser = await join(id, new FakePage());
    await typeAndWait(browser, "Hello?");
    check("no turn runs at the limit", conversation.usage.length === 0);
    conversation.bootstrap.allowance = { allowed: true, reason: null };
    await typeAndWait(browser, "Say just the word ready.");
    check(
      "it answers once the limit is lifted, though its session is gone",
      /ready/i.test(conversation.messages.at(-1)?.text ?? ""),
    );
    console.info(transcript(conversation));
    await browser.call(AGENT_RPC.end.method, {});
    await browser.close();
  },

  async provider() {
    const model = new FakeModelServer();
    await model.listen(MODEL_PORT);
    const id = randomUUID();
    const conversation = web.add(id, {
      ai: {
        kind: "api_key",
        provider: "custom",
        apiKey: null,
        baseUrl: `http://127.0.0.1:${MODEL_PORT}/v1`,
      },
      model: "fake-model",
      offeredModels: ["fake-model"],
      speech: null,
      history: [],
    });
    const last = () => conversation.messages.at(-1)?.text ?? "";
    const page = new FakePage();
    const browser = await join(id, page);
    check(
      "it says so when it can't hear",
      /can't hear you/.test(last()) === (stt.provider === null),
      last(),
    );
    await typeAndWait(browser, "Remember forty two. Which links are there?");
    check("it reads the page, and answers", /shop, about/i.test(last()));

    await typeAndWait(browser, "The About link should say Our story.");
    check("the request becomes a draft", page.draftId !== null);
    check("nothing is sent before a yes", page.saved.length === 0);
    const answer = stt.provider === null ? typeAndWait : speakAndWait;
    await answer(browser, "Yes, send it.");
    check("a yes sends it", page.saved.length === 1, page.saved[0]);

    const sent = Date.now();
    await browser.type("Describe this page.");
    await until("the long answer", () => browser.heardAfter(sent));
    await browser.call(AGENT_RPC.interrupt.method, {});
    await until("the cut off message", () =>
      conversation.messages.find((message) => message.interrupted),
    );
    check("the provider is told to stop", model.givenUp === 1);
    await typeAndWait(browser, "Which number was it?");
    check("it remembers the talk", /forty two/i.test(last()), last());

    const { usage } = conversation;
    check("each turn is counted", usage.length === 5, usage.length);
    check(
      "with no price that nobody said",
      usage.every(({ apiEquivalentUsd }) => apiEquivalentUsd === null),
    );
    check(
      "it was given the page tools only",
      model.requests.every(({ tools }) =>
        tools.every(({ function: { name } }) => /^[a-z_]+$/.test(name)),
      ),
      model.requests[0]?.tools.map((tool) => tool.function.name).join(" "),
    );
    console.info(transcript(conversation));
    await browser.call(AGENT_RPC.end.method, {});
    await browser.close();
    model.close();
  },

  async key() {
    const id = randomUUID();
    const conversation = web.add(id, {
      ai: {
        kind: "api_key",
        provider: "anthropic",
        apiKey: "sk-ant-api03-not-a-real-key",
        baseUrl: null,
      },
    });
    const browser = await join(id, new FakePage());
    await typeAndWait(browser, "Hello?");
    check(
      "a key that Claude refuses is said aloud",
      /sign in/.test(conversation.messages.at(-1)?.text ?? ""),
    );
    console.info(transcript(conversation));
    await browser.call(AGENT_RPC.end.method, {});
    await browser.close();
  },
};

function startAgent(buildDir: string | undefined) {
  const command = buildDir
    ? [`${buildDir}/main.js`, "start"]
    : ["--import", "tsx", "src/main.ts", "start"];
  return spawn(process.execPath, command, {
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      WEB_INTERNAL_URL: `http://localhost:${WEB_PORT}`,
      VOICE_AGENT_PORT: String(AGENT_PORT),
      // Read by LiveKit itself.
      LIVEKIT_AGENT_NAME_OVERRIDE: SMOKE_AGENT_NAME,
    },
  });
}

async function waitForAgent() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const healthy = await fetch(`http://localhost:${AGENT_PORT}/`).then(
      (response) => response.ok,
      () => false,
    );
    if (healthy) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("The agent did not start.");
}

async function main() {
  const args = process.argv.slice(2);
  const names = args.filter((arg) => !arg.startsWith("--built="));
  const buildDir = args.find((arg) => arg.startsWith("--built="))?.slice(8);
  const chosen = Object.entries(scenarios).filter(
    ([name]) => names.length === 0 || names.includes(name),
  );
  await web.listen(WEB_PORT);
  const agent: ChildProcess = startAgent(buildDir);
  try {
    await waitForAgent();
    for (const [name, run] of chosen) {
      console.info(`\n== ${name}`);
      await run();
    }
  } catch (error) {
    check(error instanceof Error ? error.message : String(error), false);
  } finally {
    // The agent finishes its conversations before it stops.
    for (const browser of FakeBrowser.stillOpen) {
      await browser.call(AGENT_RPC.end.method, {}).catch(() => undefined);
      await browser.close();
    }
    agent.kill("SIGINT");
    if (agent.exitCode === null) await once(agent, "exit");
    web.close();
  }
}

await main();
process.exit();
