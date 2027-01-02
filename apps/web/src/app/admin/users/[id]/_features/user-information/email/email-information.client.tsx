"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { Button } from "@workspace/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { BadgeAlert, BadgeCheck, MoreVertical } from "lucide-react";
import { EmailVerifiedToggle } from "./email-verified-toggle.client";

type EmailInformationProps = {
  userId: string;
};

export function EmailInformation({ userId }: EmailInformationProps) {
  const trpc = useTRPC();
  const emailQuery = useQuery(
    trpc.admin.users.email.get.queryOptions({
      userId,
    }),
  );

  return matchQueryStatus(emailQuery, {
    Loading: <Skeleton className="h-5 w-56" />,
    Errored: <span className="text-destructive">Failed to retrieve email</span>,
    Empty: <div />,
    Success: (query) => {
      const emailData = query.data;
      return (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                {emailData.emailVerified ? (
                  <BadgeCheck className="size-4 text-success" />
                ) : (
                  <BadgeAlert className="size-4 text-destructive" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {emailData.emailVerified
                  ? "Email verified"
                  : "Email not verified"}
              </TooltipContent>
            </Tooltip>
            <span className="min-w-0 break-all">{emailData.email}</span>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Email options">
                <MoreVertical />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-fit" align="end">
              <EmailVerifiedToggle
                userId={userId}
                isVerified={emailData.emailVerified}
              />
            </PopoverContent>
          </Popover>
        </div>
      );
    },
  });
}
