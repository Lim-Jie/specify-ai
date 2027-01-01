"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import { isVoiceEnabled } from "@/app/_domains/voice/_helpers/is-voice-enabled";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import Link from "next/link";
import type { ListVoiceConversationsOutput } from "../../conversations/_services/list-voice-conversations";

type RecentConversationsProps = {
  projectId: string;
};

const SHOWN = 5;

/** The latest voice conversations of the Project, whoever had them. */
export function RecentConversations({ projectId }: RecentConversationsProps) {
  const trpc = useTRPC();
  const conversationsQuery = useQuery(
    trpc.authenticated.projects.conversation.list.queryOptions({
      projectId,
      reviewerId: null,
      limit: SHOWN,
    }),
  );

  return (
    <aside className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Recent conversations</h2>
        <Link
          href="/conversations"
          aria-label="View all conversations"
          className="shrink-0 text-sm text-primary-text hover:underline"
        >
          View all
        </Link>
      </div>
      {matchQueryStatus(conversationsQuery, {
        Loading: (
          <div className="flex flex-col gap-5">
            {Array.from({ length: SHOWN }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ),
        Errored: (error) => (
          <p className="text-base text-destructive">{getErrorMessage(error)}</p>
        ),
        dataKey: "conversations",
        Empty: <NoConversations projectId={projectId} />,
        Success: ({ data }) => (
          <ul className="-mx-3 -mb-3 flex flex-col">
            {data.conversations.map((conversation) => (
              <li key={conversation.id}>
                <ConversationLink conversation={conversation} />
              </li>
            ))}
          </ul>
        ),
      })}
    </aside>
  );
}

type ConversationLinkProps = {
  conversation: ListVoiceConversationsOutput["conversations"][number];
};

function ConversationLink({ conversation }: ConversationLinkProps) {
  return (
    <Link
      href={`/conversations/${conversation.id}`}
      className="flex gap-3 rounded-lg p-3 ring-ring transition-colors outline-none hover:bg-accent/60 focus-visible:ring-2"
    >
      <ReviewerAvatar reviewer={conversation.reviewer} size={32} />
      <span className="flex min-w-0 flex-1 flex-col gap-1 text-base">
        <span>
          <span className="block truncate font-medium">
            {conversation.reviewer.name}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            <RelativeTime date={conversation.lastActivityAt} />
          </span>
        </span>
        <span className="line-clamp-2 text-sm break-words text-muted-foreground">
          <TextWithColors text={conversation.firstWords ?? "Nothing said"} />
        </span>
      </span>
    </Link>
  );
}

type NoConversationsProps = {
  projectId: string;
};

/** Says so when there are none because the assistant is off. */
function NoConversations({ projectId }: NoConversationsProps) {
  const trpc = useTRPC();
  const projectQuery = useQuery(
    trpc.authenticated.projects.get.queryOptions({ projectId }),
  );
  const noneYet = (
    <p className="text-base text-muted-foreground">
      No conversations yet. What your users say to the voice assistant will
      appear here.
    </p>
  );

  return matchQueryStatus(projectQuery, {
    Loading: <Skeleton className="h-12 w-full" />,
    // There are none either way, only the reason is unknown.
    Errored: noneYet,
    Empty: noneYet,
    Success: ({ data: project }) =>
      isVoiceEnabled(project.widgetConfig) ? (
        noneYet
      ) : (
        <p className="text-base text-muted-foreground">
          The voice assistant is off for this project.{" "}
          <Link
            href="/settings"
            className="underline underline-offset-4 hover:text-foreground"
          >
            Open settings
          </Link>
        </p>
      ),
  });
}
