import type { OfferedModel, ReportModels } from "@workspace/voice-protocol";
import Anthropic from "@anthropic-ai/sdk";

import type { Config } from "./config.js";
import {
  listApiModels,
  listSubscriptionModels,
} from "./claude/claude-models.js";
import { readGrokOffer } from "./grok/grok-offer.js";

const REFRESH_MS = 60 * 60_000;
/** While a sign-in did not answer, or there is none yet. */
const RETRY_MS = 5 * 60_000;
/** The dashboard may start after the agent, or start again. */
const RESEND_MS = 15_000;
const SEND_TIMEOUT_MS = 5_000;

/**
 * Tells the dashboard which models the sign-ins that only this service holds
 * can use, for as long as the service runs: the providers add models and take
 * them away. Only the models are told, never whose sign-in it is. And what this
 * service listens with for an Organization that has no key of its own.
 */
export function reportModels(config: Config) {
  const { canUseLocalLogin } = config;
  const report: ReportModels = {
    subscription: null,
    server: null,
    ...(!canUseLocalLogin && { grok: [], grokRefused: false }),
    speech: config.stt.provider,
  };
  let sending = Promise.resolve();
  const send = () => {
    sending = sending.then(async () => {
      while (!(await sendReport(config, report))) await sleep(RESEND_MS);
    });
    return sending;
  };

  void keepAsking(async () => {
    const models = await listClaudeModels(config);
    Object.assign(report, models);
    await send();
    const lists = Object.values(models);
    return lists.every(Boolean) && lists.some((one) => one?.length);
  });
  if (!canUseLocalLogin) return;
  // On its own: the check of the program takes longer than Claude's answer.
  void keepAsking(async () => {
    const { models, isRefused } = await readGrokOffer({
      onLog: (message, error) => {
        console.error(message, describe(error));
      },
    });
    const before = JSON.stringify(report);
    report.grok = models;
    report.grokRefused = isRefused;
    if (JSON.stringify(report) !== before) await send();
    return Boolean(models?.length);
  });
}

/** Asks again sooner for as long as it did not get everything. */
async function keepAsking(ask: () => Promise<boolean | undefined>) {
  for (;;) await sleep((await ask()) ? REFRESH_MS : RETRY_MS);
}

async function listClaudeModels(
  config: Config,
): Promise<Pick<ReportModels, "subscription" | "server">> {
  const { anthropicApiKey, canUseLocalLogin, dataDir } = config;
  const [subscription, server] = await Promise.all([
    canUseLocalLogin
      ? orNull("Claude Code", listSubscriptionModels(dataDir))
      : [],
    anthropicApiKey
      ? orNull("the Claude API", listApiModels(anthropicApiKey))
      : [],
  ]);
  return { subscription, server };
}

async function orNull(source: string, models: Promise<OfferedModel[]>) {
  try {
    return await models;
  } catch (error) {
    console.error(`No list of models from ${source}: ${describe(error)}`);
    return null;
  }
}

/** Of the Claude API's own errors the status only: the rest is about the key. */
function describe(error: unknown) {
  if (error instanceof Anthropic.APIError) {
    const status: unknown = error.status;
    return typeof status === "number" ? status : "no answer";
  }
  return error instanceof Error ? error.message : "unknown error";
}

async function sendReport({ web }: Config, report: ReportModels) {
  try {
    const response = await fetch(`${web.url}/api/internal/voice/models`, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${web.secret}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(report),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Never what keeps the service from ending. */
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms).unref());
}
