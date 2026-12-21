import type { PageParams } from "@/types/next";
import { ReviewerPage } from "./_features/reviewer-page.client";

export default async function Page({
  params,
}: PageParams<{ reviewerId: string }>) {
  const { reviewerId } = await params;
  return <ReviewerPage reviewerId={reviewerId} />;
}
