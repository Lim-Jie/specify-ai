import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import { GuideStep } from "../_components/guide-text";

/** Where the Console shows the Organization's key. */
const API_KEY_PAGE = "/console#anthropic-api-key";

export function AnthropicApiKeyStep() {
  return (
    <GuideStep
      title="Add your Anthropic API key"
      sentence="The voice assistant runs on it, and Anthropic bills your organization for what it uses."
    >
      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link href={API_KEY_PAGE}>Open the Console</Link>
      </Button>
    </GuideStep>
  );
}
