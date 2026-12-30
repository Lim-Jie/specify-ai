import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";

import type { GrokFault } from "./fake-grok.js";
import { PAGE_TOOL_PREFIX, USE_TOOL } from "../src/grok/grok-settings.js";
import { openStandInXai, standInSignIn } from "../src/grok/stand-in-xai.js";
import { decide } from "./fake-model-server.js";
import { writeFakeGrok } from "./write-fake-grok.js";

const BodySchema = z.object({
  input: z.array(
    z.object({
      role: z.string().optional(),
      content: z
        .union([
          z.string(),
          z
            .array(z.object({ text: z.string() }))
            .transform((parts) => parts.map(({ text }) => text).join("")),
        ])
        .optional(),
      /** What a tool answered. */
      output: z.string().optional(),
    }),
  ),
});

/**
 * A computer whose owner is signed in to a Grok program. The program is the
 * fake one, and the sign-in is nobody's.
 */
export class FakeGrokComputer {
  readonly #home: string;
  readonly #xai: Awaited<ReturnType<typeof openStandInXai>>;

  private constructor(xai: Awaited<ReturnType<typeof openStandInXai>>) {
    this.#xai = xai;
    this.#home = realpathSync(mkdtempSync(path.join(tmpdir(), "grok-home-")));
    mkdirSync(path.join(this.#home, "bin"));
    writeFileSync(path.join(this.#home, "auth.json"), standInSignIn(), {
      mode: 0o600,
    });
  }

  static async open() {
    const xai = await openStandInXai({
      answer: () => answerTo(xai.modelRequests.at(-1)?.body ?? ""),
    });
    return new FakeGrokComputer(xai);
  }

  get model() {
    return this.#xai.model;
  }

  /** What its model was sent, but for the checks of the program. */
  get requests() {
    return this.#xai.modelRequests;
  }

  /** Where the agent looks for the program and its sign-in. */
  get env() {
    return { GROK_HOME: this.#home };
  }

  /** Takes the place of the one before, as an update would. */
  install(...faults: GrokFault[]) {
    const file = path.join(this.#home, "bin", "grok");
    const { path: fake } = writeFakeGrok(this.#home, faults);
    rmSync(file, { force: true });
    // Compiled, since the agent takes no script for the program. It leads to
    // our server, unless a check has set its own.
    const variables = Object.entries(this.#xai.servers).map(
      ([name, value]) => `setenv(${quote(name)}, ${quote(value)}, 0);`,
    );
    const source = `#include <stdlib.h>
#include <unistd.h>
int main(void) {
  ${variables.join("\n  ")}
  return execl(${quote(fake)}, ${quote(fake)}, (char *)0);
}`;
    execFileSync("cc", ["-x", "c", "-o", file, "-"], { input: source });
  }

  close() {
    this.#xai.close();
    rmSync(this.#home, { recursive: true });
  }
}

/** The same talk as with any other model, through the one function Grok has. */
function answerTo(body: string) {
  const { input } = BodySchema.parse(JSON.parse(body));
  const { text = [], calls = [] } = decide(
    input.map(({ role = "tool", content, output }) => ({
      role,
      content: output ?? content,
    })),
  );
  if (calls.length > 0) {
    return calls.map(({ name, input }) => ({
      name: USE_TOOL,
      input: { tool_name: PAGE_TOOL_PREFIX + name, tool_input: input },
    }));
  }
  // The long one never comes to an end, so only a cancel ends it.
  return text.length > 20 ? { unfinished: text.join("") } : text.join("");
}

function quote(text: string) {
  return JSON.stringify(text);
}
