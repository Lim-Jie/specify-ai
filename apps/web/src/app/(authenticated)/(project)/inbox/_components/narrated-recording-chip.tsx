import { FeedbackChip } from "@/app/_domains/feedback/_components/feedback-chip";
import { formatTimecode } from "@/app/_domains/video/_helpers/format-timecode";
import { Mic } from "lucide-react";

type NarratedRecordingChipProps = {
  durationMs: number;
};

export function NarratedRecordingChip({
  durationMs,
}: NarratedRecordingChipProps) {
  return (
    <FeedbackChip title="Narrated recording">
      <Mic aria-hidden />
      <span className="sr-only">Narrated recording, </span>
      <span className="font-mono tabular-nums">
        {formatTimecode(durationMs)}
      </span>
    </FeedbackChip>
  );
}
