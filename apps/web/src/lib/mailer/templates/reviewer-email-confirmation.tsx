import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

import { emailTailwindConfig } from "./tailwind.config";

export type ReviewerEmailConfirmationEmailProps = {
  confirmLink: string;
};

// The address may be a stranger's, typed by someone else: the email carries no
// text anybody wrote, only what confirming does and how to ignore it.
export function ReviewerEmailConfirmationEmail({
  confirmLink,
}: ReviewerEmailConfirmationEmailProps) {
  return (
    <Html lang="en" dir="ltr">
      <Tailwind config={emailTailwindConfig}>
        <Head />
        <Body className="bg-secondary py-[40px] font-sans">
          <Container className="mx-auto max-w-[600px] bg-card px-[40px] py-[40px]">
            <Section>
              <Text className="mt-0 mb-[24px] text-[24px] font-bold text-foreground">
                Confirm your email address
              </Text>
              <Text className="mt-0 mb-[24px] text-[16px] leading-[24px] text-foreground">
                This address was entered to receive an email when the status of
                feedback given on a website changes. Confirm it to receive these
                updates.
              </Text>

              <Section className="mb-[32px] text-center">
                <Button
                  href={confirmLink}
                  className="box-border bg-primary px-[32px] py-[12px] text-[16px] font-medium text-primary-foreground no-underline"
                >
                  Confirm email
                </Button>
              </Section>

              <Text className="mt-0 mb-[24px] text-[14px] leading-[20px] text-muted-foreground">
                If you can&apos;t click the button, copy and paste this link
                into your browser:
              </Text>
              <Text className="mt-0 mb-[32px] text-[14px] break-all text-muted-foreground">
                {confirmLink}
              </Text>

              <Hr className="my-[32px] border-border" />

              <Text className="mt-0 mb-[8px] text-[12px] text-muted-foreground">
                If you did not expect this email, ignore it. Nothing is sent to
                this address unless it is confirmed. The link expires in 48
                hours.
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
