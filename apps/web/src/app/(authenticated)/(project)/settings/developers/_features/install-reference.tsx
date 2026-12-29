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
          term: "captureRecording",
          description: (
            <>
              <Code>false</Code> sends no recording of the page with comments.
              In HTML, <Code>{'data-capture-recording="false"'}</Code>.
            </>
          ),
        },
        {
          term: "data-specify-mask",
          description: (
            <>
              The recording keeps the text of the page, but never the value of a
              field. Add this to an element whose text is private: the recording
              shows <Code>*</Code> in its place and the assistant never gets it.
              The screenshot still shows it, but the pictures the assistant
              takes do not.
            </>
          ),
        },
        {
          term: "data-specify-block",
          description: (
            <>
              Add this to an element that must stay off the record: the
              recording keeps an empty box of its size, the screenshot leaves it
              out, and the assistant never gets its text.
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
          term: "No Talk to AI",
          description: <>Turn on the voice assistant in {settings}.</>,
        },
      ]}
    />
  );
}
