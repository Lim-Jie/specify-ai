"use client";

import { useFeedbackMutations } from "@/app/(authenticated)/(project)/inbox/_features/feedback-mutations/use-feedback-mutations";
import {
  REQUEST_TYPE_LABELS,
  type RequestType,
  RequestTypeEnum,
} from "@/app/_domains/feedback";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";

const NOT_CLASSIFIED = "unclassified";

type RequestTypeSelectProps = {
  feedbackId: string;
  value: RequestType | null;
};

export function RequestTypeSelect({
  feedbackId,
  value,
}: RequestTypeSelectProps) {
  const { updateRequestType } = useFeedbackMutations();

  return (
    <Select
      value={value ?? NOT_CLASSIFIED}
      onValueChange={(next) =>
        updateRequestType(
          feedbackId,
          next === NOT_CLASSIFIED ? null : (next as RequestType),
        )
      }
    >
      <SelectTrigger size="sm" className="w-full" aria-label="Request type">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NOT_CLASSIFIED}>Not classified</SelectItem>
        {RequestTypeEnum.options.map((requestType) => (
          <SelectItem key={requestType} value={requestType}>
            {REQUEST_TYPE_LABELS[requestType]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
