import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GrokProgram } from "./grok-program.js";
import { grokPrograms } from "../../test/grok-programs.js";
import { readGrokOffer } from "./grok-offer.js";
import { UnsafeGrokError } from "./grok-session.js";
import { openStandInXai } from "./stand-in-xai.js";

const { programs, faulty, signInFile, remove } = grokPrograms();
const sound = programs[0]?.program ?? null;

let xai: Awaited<ReturnType<typeof openStandInXai>>;
let log: string[] = [];

beforeEach(async () => {
  log = [];
  xai = await openStandInXai({
    answer: () => "Never asked.",
    models: [
      { id: "grok-a", name: "Grok A" },
      { id: "grok-b", name: "Grok B", agent_type: "codex" },
      { id: "grok-c", name: "Grok C" },
    ].map((model) => ({
      context_window: 200_000,
      api_backend: "responses",
      model: model.id,
      ...model,
    })),
  });
});
afterEach(() => {
  xai.close();
});
afterAll(remove);

function read(
  program: GrokProgram | null,
  more: {
    signInFile?: string;
    assertHeld?: (program: GrokProgram) => Promise<void>;
  } = {},
) {
  return readGrokOffer(
    { onLog: (message) => log.push(message) },
    {
      findProgram: () => program,
      assertHeld: more.assertHeld ?? (() => Promise.resolve()),
      signIn: {
        signInFile: more.signInFile ?? signInFile,
        servers: xai.servers,
      },
    },
  );
}

describe.each(programs)("readGrokOffer with $kind", ({ program }) => {
  it("offers the models that keep to the page tools", async () => {
    const { models, isRefused } = await read(program);
    expect(models?.map(({ id }) => id)).toEqual(["grok-a", "grok-c"]);
    expect(isRefused).toBe(false);
    expect(xai.modelRequests).toEqual([]);
  });
});

describe("readGrokOffer", () => {
  it("has nothing to offer without the program or a sign-in", async () => {
    const nothing = { models: [], isRefused: false };
    expect(await read(null)).toEqual(nothing);
    expect(await read(sound, { signInFile: "/nowhere" })).toEqual(nothing);
    expect(log).toEqual([]);
  });

  it("tells when the check refused the program", async () => {
    const assertHeld = () => Promise.reject(new UnsafeGrokError("Not held."));
    expect(await read(sound, { assertHeld })).toEqual({
      models: [],
      isRefused: true,
    });
    expect(log).toHaveLength(1);
  });

  it("refuses one whose every model has more than the page tools", async () => {
    expect(await read(faulty("keeps_terminal"))).toEqual({
      models: [],
      isRefused: true,
    });
  });

  it("does not know when the program gave no answer", async () => {
    const broken = { path: "/nowhere/grok", stamp: "broken" };
    expect(await read(broken)).toEqual({ models: null, isRefused: false });
  });
});
