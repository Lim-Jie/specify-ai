import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import { GuideStep } from "../_components/guide-text";

/** For a server, which runs on keys only. */
export function ConnectAssistantStep() {
  return (
    <GuideStep
      title="Connect the voice assistant"
      sentence="It needs an API key of an AI provider and one for speech to text. Each provider bills your organization for what it uses."
    >
      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link href="/integrations#api-keys">Open Integrations</Link>
      </Button>
    </GuideStep>
  );
}
