import { CodeSnippet } from "@/app/_components/code-snippet";
import { Code, GuideTerms } from "../_components/guide-text";
import { buildSecurityPolicySnippet } from "../_helpers/build-security-policy-snippet";

type SecurityHeadersProps = {
  /** Where the dashboard runs. */
  origin: string;
};

/** What a site must allow, when it sends any of these headers. */
export function SecurityHeaders({ origin }: SecurityHeadersProps) {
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
                  code={buildSecurityPolicySnippet(origin)}
                />
                <p>
                  <Code>wss://livekit.example.com</Code> stands in for the{" "}
                  <Code>LIVEKIT_PUBLIC_URL</Code> of your server. For complete
                  screenshots, <Code>connect-src</Code> also needs the hosts of
                  your images and fonts.
                </p>
              </div>
            ),
          },
          {
            term: "X-Frame-Options",
            description: (
              <>
                <Code>SAMEORIGIN</Code>, not <Code>DENY</Code>.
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
