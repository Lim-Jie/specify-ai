import { Link, Text } from "@react-email/components";
import { EmailBox, EmailLayout, EmailLink, EmailText } from "./email-layout";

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

const MUTED =
  "mt-0 text-[14px] leading-[22px] text-muted-foreground email-muted";

// Every text here but the copy is written by someone else: the Project's name
// by the team, each title by the client. React escapes it; it is capped before.
export function FeedbackStatusUpdateEmail({
  projectName,
  items,
  unsubscribeLink,
}: FeedbackStatusUpdateEmailProps) {
  return (
    <EmailLayout
      title="Your feedback has an update"
      note={
        <>
          You receive this email because you confirmed this address for updates
          on the feedback you give.{" "}
          <Link
            href={unsubscribeLink}
            className="email-muted text-muted-foreground underline"
          >
            Stop these emails
          </Link>
          .
        </>
      }
    >
      <EmailText>
        {items.length === 1
          ? "The team changed the status of an item you reported"
          : `The team changed the status of ${items.length} items you reported`}
        {projectName ? ` on ${projectName}.` : "."}
      </EmailText>

      {items.map((item, index) => (
        <EmailBox key={index}>
          <Text className={`${MUTED} mb-[4px]`}>{item.ticketId}</Text>
          <Text className="email-ink mt-0 mb-[12px] text-[16px] leading-[24px] font-semibold break-words text-foreground">
            {item.title}
          </Text>
          <Text className="email-ink mt-0 mb-[4px] text-[14px] leading-[22px] font-semibold text-foreground">
            {item.statusLabel}
          </Text>
          <Text className={`${MUTED} mb-0`}>{item.statusSentence}</Text>
          {item.link ? (
            <Text className="mt-[12px] mb-0 text-[14px] leading-[22px]">
              <EmailLink href={item.link}>Open the page</EmailLink>
            </Text>
          ) : null}
        </EmailBox>
      ))}
    </EmailLayout>
  );
}
