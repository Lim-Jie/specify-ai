import { PublicMessage } from "@/app/_components/public-message";
import type { PageParams } from "@/types/next";
import type { Metadata } from "next";
import { TokenActionForm } from "../_components/token-action-form";

export const metadata: Metadata = { title: "Confirm your email address" };

export default async function ConfirmEmailPage({ searchParams }: PageParams) {
  const { token, result } = await searchParams;

  if (result === "confirmed") {
    return (
      <PublicMessage
        title="Email confirmed"
        description="You will receive an email when the status of your feedback changes. Each email has a link to stop them."
      />
    );
  }
  if (result === "invalid" || typeof token !== "string" || !token) {
    return (
      <PublicMessage
        title="This link no longer works"
        description="It expired, or the address was changed since it was sent. Enter your address again to receive a new link."
      />
    );
  }

  return (
    <PublicMessage
      title="Confirm your email address"
      description="Confirm to receive an email when the status of your feedback changes."
    >
      <TokenActionForm
        action="/api/email/confirm"
        token={token}
        label="Confirm email"
      />
    </PublicMessage>
  );
}
