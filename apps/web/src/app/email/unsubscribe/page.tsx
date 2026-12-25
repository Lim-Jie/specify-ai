import { PublicMessage } from "@/app/_components/public-message";
import type { PageParams } from "@/types/next";
import type { Metadata } from "next";
import { TokenActionForm } from "../_components/token-action-form";

export const metadata: Metadata = { title: "Stop status emails" };

export default async function UnsubscribeEmailPage({
  searchParams,
}: PageParams) {
  const { token, result } = await searchParams;

  if (result === "unsubscribed") {
    return (
      <PublicMessage
        title="Status emails stopped"
        description="You will not receive more emails about the status of your feedback."
      />
    );
  }
  if (result === "invalid" || typeof token !== "string" || !token) {
    return (
      <PublicMessage
        title="This link no longer works"
        description="The address it was sent to no longer receives status emails."
      />
    );
  }

  return (
    <PublicMessage
      title="Stop status emails"
      description="Confirm and you will not receive more emails about the status of your feedback."
    >
      <TokenActionForm
        action="/api/email/unsubscribe"
        token={token}
        label="Stop emails"
      />
    </PublicMessage>
  );
}
