import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

import { emailTailwindConfig } from "./tailwind.config";

export type FeedbackStatusUpdateItem = {
  /** The short ID the team uses for it too, such as `ACM-12`. */
  ticketId: string;
  title: string;
  statusLabel: string;
  statusSentence: string;
  /** A page the client can open; null when the Project has no web address. */
  link: string | null;
};

export type FeedbackStatusUpdateEmailProps = {
  projectName: string;
  items: FeedbackStatusUpdateItem[];
  unsubscribeLink: string;
};

// Every text here but the copy is written by someone else: the Project's name
// by the team, each title by the client. React escapes it; it is capped before.
export function FeedbackStatusUpdateEmail({
  projectName,
  items,
  unsubscribeLink,
}: FeedbackStatusUpdateEmailProps) {
  return (
    <Html lang="en" dir="ltr">
      <Tailwind config={emailTailwindConfig}>
        <Head />
        <Body className="bg-secondary py-[40px] font-sans">
          <Container className="mx-auto max-w-[600px] bg-card px-[40px] py-[40px]">
            <Section>
              <Text className="mt-0 mb-[8px] text-[24px] font-bold text-foreground">
                Your feedback has an update
              </Text>
              <Text className="mt-0 mb-[24px] text-[16px] leading-[24px] text-muted-foreground">
                {items.length === 1
                  ? "The team changed the status of an item you reported"
                  : `The team changed the status of ${items.length} items you reported`}
                {projectName ? ` on ${projectName}.` : "."}
              </Text>

              {items.map((item, index) => (
                <Section
                  key={index}
                  className="mb-[16px] border border-solid border-border px-[20px] py-[16px]"
                >
                  <Text className="mt-0 mb-[4px] font-mono text-[12px] leading-[16px] text-muted-foreground">
                    {item.ticketId}
                  </Text>
                  <Text className="mt-0 mb-[8px] text-[16px] leading-[24px] font-medium break-words text-foreground">
                    {item.title}
                  </Text>
                  <Text className="mt-0 mb-[4px] text-[14px] leading-[20px] text-foreground">
                    <strong>{item.statusLabel}</strong>
                  </Text>
                  <Text className="mt-0 mb-0 text-[14px] leading-[20px] text-muted-foreground">
                    {item.statusSentence}
                  </Text>
                  {item.link ? (
                    <Text className="mt-[8px] mb-0 text-[14px] leading-[20px]">
                      <Link href={item.link} className="text-primary underline">
                        Open the page
                      </Link>
                    </Text>
                  ) : null}
                </Section>
              ))}

              <Hr className="my-[32px] border-border" />

              <Text className="mt-0 mb-[8px] text-[12px] leading-[18px] text-muted-foreground">
                You receive this email because you confirmed this address for
                updates on the feedback you give.{" "}
                <Link
                  href={unsubscribeLink}
                  className="text-muted-foreground underline"
                >
                  Stop these emails
                </Link>
                .
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
