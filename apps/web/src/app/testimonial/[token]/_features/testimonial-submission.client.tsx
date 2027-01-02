"use client";

import { TestimonialLinkExpired } from "../_components/testimonial-link-expired";
import { TestimonialThankYou } from "../_components/testimonial-thank-you";
import { TestimonialForm } from "./testimonial-form.client";
import type { TestimonialPrefill } from "./use-submit-testimonial";
import { useSubmitTestimonial } from "./use-submit-testimonial";

type TestimonialSubmissionProps = {
  token: string;
  prefill: TestimonialPrefill;
};

export function TestimonialSubmission({
  token,
  prefill,
}: TestimonialSubmissionProps) {
  const { submitted, expired, ...formProps } = useSubmitTestimonial({
    token,
    prefill,
  });

  if (expired) return <TestimonialLinkExpired />;
  if (submitted) return <TestimonialThankYou testimonial={submitted} />;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-center text-base text-muted-foreground">
        Share your experience
      </h1>
      <TestimonialForm token={token} prefill={prefill} {...formProps} />
    </div>
  );
}
