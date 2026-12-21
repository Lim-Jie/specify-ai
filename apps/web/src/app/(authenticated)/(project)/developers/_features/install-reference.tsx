import Link from "next/link";
import { Code, GUIDE_LINK, GuideTerms } from "../_components/guide-text";

type InstallReferenceProps = {
  /** What to do when the dashboard does not know the address of the site. */
  origin: React.ReactNode;
};

export function InstallReference({ origin }: InstallReferenceProps) {
  const settings = (
    <Link href="/settings" className={GUIDE_LINK}>
      Settings
    </Link>
  );

  return (
    <GuideTerms
      terms={[
        {
          term: "position",
          description: (
            <>
              <Code>bottom-right</Code>, <Code>bottom-left</Code>,{" "}
              <Code>top-right</Code>, <Code>top-left</Code>,{" "}
              <Code>middle-right</Code> or <Code>middle-left</Code>. In HTML,{" "}
              <Code>data-position</Code>.
            </>
          ),
        },
        {
          term: "color",
          description: (
            <>
              Any CSS color, such as <Code>#2b7bb5</Code>. In HTML,{" "}
              <Code>data-color</Code>.
            </>
          ),
        },
        {
          term: "No button",
          description: (
            <>
              Open <Code>/?specify</Code> again, and check that the widget is on
              in {settings}.
            </>
          ),
        },
        { term: "Origin not allowed", description: origin },
        {
          term: "No Speak with AI",
          description: <>Turn on the voice assistant in {settings}.</>,
        },
      ]}
    />
  );
}
