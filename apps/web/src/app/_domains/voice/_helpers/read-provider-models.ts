import {
  type AiProvider,
  type OfferedModel,
  OfferedModelSchema,
} from "@workspace/voice-protocol";
import { cutText } from "@workspace/widget-core";
import { z } from "zod";

// What the lists say of a model, each in words of its own. A field that a
// provider leaves out, or writes in another shape, says nothing.
const ListedModelSchema = z.object({
  id: z.string().optional().catch(undefined),
  /** OpenAI, for a ChatGPT plan. */
  slug: z.string().optional().catch(undefined),
  visibility: z.string().optional().catch(undefined),
  name: z.string().optional().catch(undefined),
  display_name: z.string().optional().catch(undefined),
  displayName: z.string().optional().catch(undefined),
  created: z.number().optional().catch(undefined),
  /** Groq. */
  active: z.boolean().optional().catch(undefined),
  /** Together AI. */
  type: z.string().optional().catch(undefined),
  /** Fireworks AI. */
  supports_chat: z.boolean().optional().catch(undefined),
  supports_tools: z.boolean().optional().catch(undefined),
  /** Mistral. */
  capabilities: z
    .object({
      completion_chat: z.boolean().optional(),
      function_calling: z.boolean().optional(),
    })
    .optional()
    .catch(undefined),
  deprecation: z.string().nullable().optional().catch(undefined),
  /** Gemini. */
  supportedGenerationMethods: z.array(z.string()).optional().catch(undefined),
  /** OpenRouter. */
  supported_parameters: z.array(z.string()).optional().catch(undefined),
  architecture: z
    .object({ output_modalities: z.array(z.string()).optional() })
    .optional()
    .catch(undefined),
});
type ListedModel = z.infer<typeof ListedModelSchema>;

const ListSchema = z.union([
  z.array(z.unknown()),
  z.object({ data: z.array(z.unknown()) }).transform(({ data }) => data),
  z.object({ models: z.array(z.unknown()) }).transform(({ models }) => models),
]);

// Models that do not hold a conversation in text, by what they are called. Most
// lists have the names only.
const OTHER_WORK =
  /embed|whisper|transcri|speech|audio|realtime|image|imagine|video|dall-e|moderation|rerank|robotics|computer-use|deep-research|search-(preview|api)|turbo-instruct|davinci|babbage|guard|(^|[-_/])(tts|live|ocr|veo|sora|orpheus|lyria)/i;
/** `gpt-6.1-terra-2026-10-02`: the same model, held at one day. */
const DATED = /-\d{4}-\d{2}-\d{2}$/;

/**
 * The models of a provider's own list that the assistant can talk with, in the
 * order it gives them, or the newest first where it says when each was made.
 * Null when the answer is no list.
 */
export function readProviderModels(
  provider: AiProvider,
  body: unknown,
): OfferedModel[] | null {
  const { data: entries } = ListSchema.safeParse(body);
  if (!entries) return null;

  const listed = entries
    .flatMap((entry) => ListedModelSchema.safeParse(entry).data ?? [])
    .filter(canTalk)
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0));
  const models = new Map<string, OfferedModel>();
  for (const model of listed) {
    const offered = readModel(provider, model);
    if (offered && !models.has(offered.id)) models.set(offered.id, offered);
  }
  return [...models.values()];
}

function canTalk(model: ListedModel) {
  const { capabilities, architecture } = model;
  return (
    (model.visibility ?? "list") === "list" &&
    model.active !== false &&
    (model.type === undefined || ["chat", "model"].includes(model.type)) &&
    model.supports_chat !== false &&
    model.supports_tools !== false &&
    capabilities?.completion_chat !== false &&
    capabilities?.function_calling !== false &&
    !model.deprecation &&
    (model.supportedGenerationMethods?.includes("generateContent") ?? true) &&
    // The assistant works through tools, so a model has to take them.
    (model.supported_parameters?.includes("tools") ?? true) &&
    (architecture?.output_modalities?.every((kind) => kind === "text") ?? true)
  );
}

function readModel(
  provider: AiProvider,
  model: ListedModel,
): OfferedModel | null {
  // Gemini has no id, and a name such as `models/gemini-helium`.
  const id = (model.slug ?? model.id ?? model.name)?.replace(/^models\//, "");
  if (!id) return null;
  // An address of one's own lists what its owner put there.
  if (provider !== "custom" && (OTHER_WORK.test(id) || DATED.test(id))) {
    return null;
  }
  const name = model.display_name ?? model.displayName ?? model.name;
  const { data } = OfferedModelSchema.safeParse({
    id,
    name: name && !name.startsWith("models/") ? cutText(name.trim(), 100) : id,
  });
  return data ?? null;
}
