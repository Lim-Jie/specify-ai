import type { PageParams } from "@/types/next";
import { ConversationPage } from "./_features/conversation-page.client";

export default async function Page({
  params,
}: PageParams<{ conversationId: string }>) {
  const { conversationId } = await params;
  return <ConversationPage conversationId={conversationId} />;
}
