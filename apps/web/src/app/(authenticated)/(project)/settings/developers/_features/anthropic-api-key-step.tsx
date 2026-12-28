import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import { GuideStep } from "../_components/guide-text";

/** Where Account settings shows the Organization's key. */
const API_KEY_PAGE = "/account/settings#claude-connection";

export function AnthropicApiKeyStep() {
  return (
    <GuideStep
      title="Add an Anthropic API key"
      sentence="The voice assistant runs on it, and Anthropic bills your organization for what it uses."
    >
      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link href={API_KEY_PAGE}>Open account settings</Link>
      </Button>
    </GuideStep>
  );
}
