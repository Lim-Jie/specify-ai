import { EmailAction, EmailLayout, EmailText } from "./email-layout";

export type NarratedRecordingLimitReachedEmailProps = {
  organizationName: string;
  limit: number;
  /** The day the count starts again, formatted. Absent on the free Plan, whose total never starts again. */
  startsAgainOn?: string;
  billingLink: string;
};

export function NarratedRecordingLimitReachedEmail({
  organizationName,
  limit,
  startsAgainOn,
  billingLink,
}: NarratedRecordingLimitReachedEmailProps) {
  return (
    <EmailLayout
      title="Narrated recording limit reached"
      note="Narrated recordings already received stay playable with their transcripts."
    >
      <EmailText>
        <strong>{organizationName}</strong>{" "}
        {startsAgainOn
          ? `has received its ${limit} narrated recordings for this month.`
          : `has reached its total of ${limit} narrated recordings on the free plan.`}
      </EmailText>
      <EmailText>
        {startsAgainOn
          ? `Reviewers are no longer offered a narrated recording. The count starts again on ${startsAgainOn}.`
          : "Reviewers are no longer offered a narrated recording. Removing a narrated recording frees a place, and changing plan raises the limit."}
      </EmailText>
      <EmailAction href={billingLink}>View billing</EmailAction>
    </EmailLayout>
  );
}
