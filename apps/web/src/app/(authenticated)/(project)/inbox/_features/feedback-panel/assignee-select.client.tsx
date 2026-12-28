"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import { AssigneeOptions } from "./assignee-options.client";
import { useOrgMembers } from "./use-org-members";
import { Button } from "@workspace/ui/components/button";
import {
  Select,
  SelectContent,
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
          <AssigneeOptions members={members} />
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
