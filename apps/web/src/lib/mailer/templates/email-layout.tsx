import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { emailTailwindConfig } from "./tailwind.config";

// Written out, because the `dark:` variant comes out nested in its rule, which
// fewer programs read. `Body` gives its background to the cell inside it too.
const DARK_STYLES = `
@media (prefers-color-scheme: dark) {
  .email-page, .email-page > table > tbody > tr > td { background-color: #0b0b0b !important; }
  .email-card { background-color: #111111 !important; border-color: #2c2c2c !important; }
  .email-ink { color: #ededed !important; }
  .email-muted { color: #a6a6a6 !important; }
  .email-link { color: #ff8a47 !important; }
}
`;

type EmailDocumentProps = {
  className: string;
  children: ReactNode;
};

function EmailDocument({ className, children }: EmailDocumentProps) {
  return (
    <Html lang="en" dir="ltr">
      <Tailwind config={emailTailwindConfig}>
        <Head>
          {/* The email brings dark colours of its own, so a program does not
              have to invent them. */}
          <meta name="color-scheme" content="light dark" />
          <meta name="supported-color-schemes" content="light dark" />
          <style>{DARK_STYLES}</style>
        </Head>
        <Body className={`m-0 font-sans ${className}`}>{children}</Body>
      </Tailwind>
    </Html>
  );
}

type EmailLayoutProps = {
  title: string;
  /** Why the email came, or what to do about it, under the frame. */
  note: ReactNode;
  children: ReactNode;
};

/** The frame of every email about something that happened in Specify. */
export function EmailLayout({ title, note, children }: EmailLayoutProps) {
  return (
    <EmailDocument className="email-page bg-secondary px-[12px] py-[40px]">
      <Container className="mx-auto max-w-[560px]">
        {/* The name is text, so it shows where pictures are off. */}
        <Text className="email-ink mt-0 mb-[20px] text-[18px] leading-[24px] font-semibold text-foreground">
          Specify
        </Text>
        <Section className="email-card rounded-[12px] border border-solid border-border bg-card p-[32px]">
          <Heading
            as="h1"
            className="email-ink mt-0 mb-[16px] text-[24px] leading-[32px] font-semibold text-foreground"
          >
            {title}
          </Heading>
          {children}
        </Section>
        <Text className="email-muted mt-[20px] mb-0 text-[13px] leading-[20px] text-muted-foreground">
          {note}
        </Text>
      </Container>
    </EmailDocument>
  );
}

type PlainEmailProps = {
  children: ReactNode;
};

/** No frame, no button and no Preview, as a note typed by hand. */
export function PlainEmail({ children }: PlainEmailProps) {
  return (
    <EmailDocument className="email-page bg-background">
      <Container className="mx-0 max-w-[560px] px-[8px] py-[8px]">
        {children}
      </Container>
    </EmailDocument>
  );
}

type EmailTextProps = {
  children: ReactNode;
};

export function EmailText({ children }: EmailTextProps) {
  return (
    <Text className="email-ink mt-0 mb-[16px] text-[16px] leading-[24px] text-foreground">
      {children}
    </Text>
  );
}

/** What is said less loudly than the rest. */
export function EmailNote({ children }: EmailTextProps) {
  return (
    <Text className="email-muted mt-0 mb-[16px] text-[14px] leading-[22px] text-muted-foreground">
      {children}
    </Text>
  );
}

/** A box within the frame, for what somebody wrote. */
export function EmailBox({ children }: EmailTextProps) {
  return (
    <Section className="email-card mt-[16px] rounded-[10px] border border-solid border-border px-[20px] py-[16px]">
      {children}
    </Section>
  );
}

type EmailLinkProps = {
  href: string;
  children: ReactNode;
};

export function EmailLink({ href, children }: EmailLinkProps) {
  return (
    <Link
      href={href}
      className="email-link break-all text-primary-text underline"
    >
      {children}
    </Link>
  );
}

type EmailActionProps = {
  /** Absent only where a template is rendered without its data. */
  href: string | undefined;
  children: ReactNode;
};

/** The button of the email, and its address for a program without buttons. */
export function EmailAction({ href, children }: EmailActionProps) {
  return (
    <>
      <Section className="mt-[8px] mb-[24px]">
        <Button
          href={href}
          className="box-border rounded-[8px] bg-primary px-[24px] py-[12px] text-[16px] leading-[24px] font-semibold text-primary-foreground no-underline"
        >
          {children}
        </Button>
      </Section>
      <Text className="email-muted mt-0 mb-0 text-[14px] leading-[22px] break-all text-muted-foreground">
        If the button does not work, open this link:
        <br />
        {href}
      </Text>
    </>
  );
}
