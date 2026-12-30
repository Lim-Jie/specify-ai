import { ClaudeCodeIcon } from "@workspace/ui/components/icons/claude-code-icon";
import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import { GeminiIcon } from "@workspace/ui/components/icons/gemini-icon";
import { GrokIcon } from "@workspace/ui/components/icons/grok-icon";
import { OpenAiIcon } from "@workspace/ui/components/icons/openai-icon";
import { KeyRound } from "lucide-react";
import type { AiConnectionRef } from "../_helpers/ai-connection-ref";

type ConnectionIconProps = {
  connection: AiConnectionRef;
};

/** The mark that people know a provider by, or a key. */
export function ConnectionIcon({
  connection: { kind, provider },
}: ConnectionIconProps) {
  if (provider === "anthropic") {
    return kind === "subscription" ? <ClaudeCodeIcon /> : <ClaudeIcon />;
  }
  if (provider === "openai") return <OpenAiIcon />;
  if (provider === "google") return <GeminiIcon />;
  if (provider === "xai") return <GrokIcon />;
  return <KeyRound />;
}
