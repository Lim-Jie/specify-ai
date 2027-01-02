"use client";

import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { ListVoiceConversationsOutput } from "../_services/list-voice-conversations";

type ConversationsTableProps = {
  conversations: ListVoiceConversationsOutput["conversations"];
};

export function ConversationsTable({ conversations }: ConversationsTableProps) {
  const router = useRouter();

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="*:first:pl-5 *:last:pr-5 hover:bg-transparent">
            <TableHead>User</TableHead>
            <TableHead className="w-full">First words</TableHead>
            <TableHead>Messages</TableHead>
            <TableHead>Comments</TableHead>
            <TableHead>Last active</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {conversations.map((conversation) => {
            const href = `/conversations/${conversation.id}` as const;
            return (
              <TableRow
                key={conversation.id}
                className="h-13 cursor-pointer *:py-1 *:first:pl-5 *:last:pr-5"
                onClick={() => router.push(href)}
              >
                <TableCell className="font-medium">
                  <Link
                    href={href}
                    onClick={(event) => event.stopPropagation()}
                    className="flex items-center gap-3 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ReviewerAvatar
                      reviewer={conversation.reviewer}
                      size={28}
                    />
                    {conversation.reviewer.name}
                  </Link>
                </TableCell>
                {/* A max width of zero lets a long sentence truncate. */}
                <TableCell className="max-w-0 min-w-48 truncate text-muted-foreground">
                  <TextWithColors
                    text={conversation.firstWords ?? "Nothing said"}
                  />
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {conversation.messageCount}
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {conversation.feedbackCount}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {conversation.lastActivityAt.toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
