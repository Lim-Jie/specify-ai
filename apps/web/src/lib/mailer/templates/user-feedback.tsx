import { Text } from "@react-email/components";
import { EmailBox, EmailLayout, EmailText } from "./email-layout";

type UserFeedbackProps = {
  senderName?: string;
  senderEmail?: string;
  message?: string;
};

export function UserFeedback({
  senderName = "A user",
  senderEmail = "user@example.com",
  message = "This is a sample feedback message.",
}: UserFeedbackProps) {
  return (
    <EmailLayout
      title="New feedback"
      note="This message was sent via the application feedback form."
    >
      <EmailText>
        <strong>{senderName}</strong> ({senderEmail}) sent feedback:
      </EmailText>
      <EmailBox>
        <Text className="email-ink m-0 text-[16px] leading-[24px] whitespace-pre-line text-foreground">
          {message}
        </Text>
      </EmailBox>
    </EmailLayout>
  );
}
