"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import { useOrgMembers } from "./use-org-members";
import { resolveS3Url } from "@/utils/url/resolve-s3-url";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { Button } from "@workspace/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";

type AssigneeSelectProps = {
  feedbackId: string;
  value: string | null;
};

export function AssigneeSelect({ feedbackId, value }: AssigneeSelectProps) {
  const { updateAssignee } = useFeedbackMutations();
  const { members, currentMemberId } = useOrgMembers();

  return (
    <div className="flex w-full flex-col items-start gap-1">
      <Select
        value={value ?? "unassigned"}
        onValueChange={(v) =>
          updateAssignee(feedbackId, v === "unassigned" ? null : v)
        }
      >
        <SelectTrigger size="sm" className="w-full" aria-label="Assignee">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="unassigned">Unassigned</SelectItem>
          {members.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              <div className="flex items-center gap-2">
                <Avatar className="size-5">
                  <AvatarImage
                    src={member.image ? resolveS3Url(member.image) : undefined}
                    className="object-cover"
                  />
                  <AvatarFallback className="text-[10px]">
                    {member.name?.charAt(0).toUpperCase() ?? "?"}
                  </AvatarFallback>
                </Avatar>
                {member.name ?? "Unknown"}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {currentMemberId && value !== currentMemberId && (
        <Button
          variant="link"
          size="sm"
          // On a wide screen, at the right of the field's label.
          className="h-auto px-0 py-0 text-xs lg:absolute lg:top-0 lg:right-0"
          onClick={() => updateAssignee(feedbackId, currentMemberId)}
        >
          Assign to me
        </Button>
      )}
    </div>
  );
}
