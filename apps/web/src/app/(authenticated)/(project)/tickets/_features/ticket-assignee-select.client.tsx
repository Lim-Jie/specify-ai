"use client";

import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { useState } from "react";
import { useFeedbackMutations } from "../../inbox/_features/feedback-mutations/use-feedback-mutations";
import {
  AssigneeName,
  AssigneeOptions,
} from "../../inbox/_features/feedback-panel/assignee-options.client";
import { useOrgMembers } from "../../inbox/_features/feedback-panel/use-org-members";
import type { ListTicketsOutput } from "../_services/list-tickets";

type TicketAssigneeSelectProps = {
  feedbackId: string;
  ticketId: string;
  assignee: ListTicketsOutput["tickets"][number]["assignee"];
};

/** Who has the ticket, changed in its row. */
export function TicketAssigneeSelect({
  feedbackId,
  ticketId,
  assignee,
}: TicketAssigneeSelectProps) {
  const { updateAssignee, pendingAssigneeId } = useFeedbackMutations();
  const { members } = useOrgMembers();
  const [isOpen, setIsOpen] = useState(false);

  const shown =
    pendingAssigneeId === undefined
      ? assignee
      : (members.find((member) => member.id === pendingAssigneeId) ?? null);

  return (
    <Select
      open={isOpen}
      onOpenChange={setIsOpen}
      value={shown?.id ?? "unassigned"}
      onValueChange={(next) =>
        updateAssignee(feedbackId, next === "unassigned" ? null : next)
      }
    >
      <SelectTrigger
        size="sm"
        aria-label={`Assignee of ${ticketId}`}
        // The frame shows under the pointer. A finger has no such hint, so it
        // gets the arrow, which takes a column of its own.
        className="-ml-2 w-32 border-transparent px-2 text-sm hover:border-input data-[state=open]:border-input dark:bg-transparent pointer-coarse:w-38 [&>svg]:hidden pointer-coarse:[&>svg]:block"
      >
        <SelectValue>
          {shown ? (
            <AssigneeName assignee={shown} />
          ) : (
            <span className="text-muted-foreground">Unassigned</span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {/* A closed select still renders its options, times every row. */}
        {isOpen && <AssigneeOptions members={members} />}
      </SelectContent>
    </Select>
  );
}
