import type { OfferedModel } from "@workspace/voice-protocol";

import type { BrainInput } from "../brain.js";
import type { GrokProgram } from "./grok-program.js";
import { assertHeld } from "./grok-check.js";
import { findGrok, grokSignInFile } from "./grok-program.js";
import type { GrokSessionInput } from "./grok-session.js";
import {
  GrokSession,
  GrokSignedOutError,
  UnsafeGrokError,
} from "./grok-session.js";

export type GrokOffer = {
  /** Empty without a usable sign-in, null when the program did not say. */
  models: OfferedModel[] | null;
  /** It is installed, and could not be shown to keep to the page tools. */
  isRefused: boolean;
};

/** What a test puts its own in for. */
type GrokOfferParts = {
  findProgram: () => GrokProgram | null;
  assertHeld: (program: GrokProgram) => Promise<void>;
  signIn: SignIn;
};
type SignIn = Pick<GrokSessionInput, "signInFile" | "servers">;

/**
 * What the Grok sign-in of this computer can run the assistant on. It is asked
 * no question, so this uses nothing of the plan.
 */
export async function readGrokOffer(
  { onLog }: Pick<BrainInput, "onLog">,
  parts: GrokOfferParts = {
    findProgram: findGrok,
    assertHeld,
    signIn: { signInFile: grokSignInFile() },
  },
): Promise<GrokOffer> {
  const program = parts.findProgram();
  if (!program) return { models: [], isRefused: false };
  try {
    await parts.assertHeld(program);
    return await listGrokModels(program, parts.signIn);
  } catch (error) {
    if (error instanceof GrokSignedOutError) {
      return { models: [], isRefused: false };
    }
    onLog("No list of models from Grok.", error);
    return error instanceof UnsafeGrokError
      ? { models: [], isRefused: true }
      : { models: null, isRefused: false };
  }
}

/**
 * A model can bring tools of its own, so each is tried, and only those that
 * leave the page tools alone are offered.
 */
async function listGrokModels(
  program: GrokProgram,
  signIn: SignIn,
): Promise<GrokOffer> {
  const first = await openWith(program, signIn, null);
  const models: OfferedModel[] = [];
  for (const model of first.models) {
    if (await isHeldWith(program, signIn, model.id)) models.push(model);
  }
  return { models, isRefused: first.models.length > 0 && models.length === 0 };
}

async function isHeldWith(program: GrokProgram, signIn: SignIn, model: string) {
  try {
    await openWith(program, signIn, model);
    return true;
  } catch (error) {
    if (error instanceof UnsafeGrokError) return false;
    throw error;
  }
}

async function openWith(
  program: GrokProgram,
  signIn: SignIn,
  model: string | null,
) {
  const session = await GrokSession.open({
    program,
    ...signIn,
    systemPrompt: "You are asked nothing.",
    tools: [],
    model,
  });
  await session.close();
  return { models: session.models };
}
