"use client";

import { resolveS3Url } from "@/utils/url/resolve-s3-url";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { SelectItem } from "@workspace/ui/components/select";
import type { useOrgMembers } from "./use-org-members";

type OrgMember = ReturnType<typeof useOrgMembers>["members"][number];

type AssigneeOptionsProps = {
  members: OrgMember[];
};

/** What an assignee select offers: nobody, then each Member. */
export function AssigneeOptions({ members }: AssigneeOptionsProps) {
  return (
    <>
      <SelectItem value="unassigned">Unassigned</SelectItem>
      {members.map((member) => (
        <SelectItem key={member.id} value={member.id}>
          <AssigneeName assignee={member} />
        </SelectItem>
      ))}
    </>
  );
}

type AssigneeNameProps = {
  assignee: Pick<OrgMember, "name" | "image">;
};

export function AssigneeName({ assignee }: AssigneeNameProps) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar className="size-5">
        <AvatarImage
          src={assignee.image ? resolveS3Url(assignee.image) : undefined}
          className="object-cover"
        />
        <AvatarFallback className="text-[10px]">
          {assignee.name?.charAt(0).toUpperCase() ?? "?"}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">{assignee.name ?? "Unknown"}</span>
    </div>
  );
}
