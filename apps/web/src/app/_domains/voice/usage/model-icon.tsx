import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import { isClaudeModel } from "@workspace/voice-protocol";
import { Sparkles } from "lucide-react";

type ModelIconProps = {
  model: string;
};

/** Claude's own mark, and one for all the others: an id does not say whose. */
export function ModelIcon({ model }: ModelIconProps) {
  const Icon = isClaudeModel(model) ? ClaudeIcon : Sparkles;
  return <Icon className="size-4 shrink-0" aria-hidden />;
}
