import { CodeSnippet } from "@/app/_components/code-snippet";
import { Code, GuideTerms } from "../_components/guide-text";
import { buildSecurityPolicySnippet } from "../_helpers/build-security-policy-snippet";

type SecurityHeadersProps = {
  /** Where the dashboard runs. */
  origin: string;
  /** Where browsers reach the voice server, or null when there is none. */
  voiceAddress: string | null;
};

/** What a site must allow, when it sends any of these headers. */
export function SecurityHeaders({
  origin,
  voiceAddress,
}: SecurityHeadersProps) {
  return (
    <div className="border-t">
      <GuideTerms
        terms={[
          {
            term: "HTTPS",
            description: "The microphone needs it.",
          },
          {
            term: "Content-Security-Policy",
            description: (
              <div className="flex flex-col gap-2">
                <CodeSnippet
                  language="HTTP"
                  code={buildSecurityPolicySnippet(origin, voiceAddress)}
                />
                <p>
                  For complete screenshots, also add the hosts of your images
                  and fonts to <Code>connect-src</Code>.
                </p>
              </div>
            ),
          },
          {
            term: "X-Frame-Options",
            description: (
              <>
                <Code>SAMEORIGIN</Code>, not <Code>DENY</Code>. Browsers ignore
                it when the policy has <Code>frame-ancestors</Code>.
              </>
            ),
          },
          {
            term: "Permissions-Policy",
            description: <Code>microphone=(self)</Code>,
          },
        ]}
      />
    </div>
  );
}
