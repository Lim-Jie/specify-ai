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
    <Table>
      <TableHeader>
        <TableRow>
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
              className="cursor-pointer"
              onClick={() => router.push(href)}
            >
              <TableCell className="font-medium">
                <Link
                  href={href}
                  onClick={(event) => event.stopPropagation()}
                  className="flex items-center gap-2.5"
                >
                  <ReviewerAvatar reviewer={conversation.reviewer} size={28} />
                  {conversation.reviewer.name}
                </Link>
              </TableCell>
              {/* A max width of zero lets a long sentence truncate. */}
              <TableCell className="max-w-0 min-w-48 truncate text-muted-foreground">
                <TextWithColors
                  text={conversation.firstWords ?? "Nothing said"}
                />
              </TableCell>
              <TableCell className="tabular-nums">
                {conversation.messageCount}
              </TableCell>
              <TableCell className="tabular-nums">
                {conversation.feedbackCount}
              </TableCell>
              <TableCell className="text-muted-foreground">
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
  );
}
