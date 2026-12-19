import type { voice } from "@livekit/agents";
import type { AudioFrame } from "@livekit/rtc-node";

const SPOKEN_TEXT = "specify.spokenText";

export type OnSpokenText = (
  text: string,
  options?: { endOfSegment: boolean },
) => void;

/** Spreads a text over the sound it became. */
export function markSpokenText(frames: AudioFrame[], text: string) {
  const perFrame = text.length / frames.length;
  for (const [index, frame] of frames.entries()) {
    frame.userdata[SPOKEN_TEXT] = text.slice(
      Math.round(index * perFrame),
      Math.round((index + 1) * perFrame),
    );
  }
}

/**
 * Passes the words on as their sound is handed over to be played, which is
 * shortly before they are heard. Words the User talked over never get there.
 */
export function followSpokenText(
  output: voice.AudioOutput,
  onText: OnSpokenText,
) {
  const captureFrame = output.captureFrame.bind(output);
  output.captureFrame = (frame) => {
    const text = frame.userdata[SPOKEN_TEXT];
    if (typeof text === "string" && text !== "") onText(text);
    return captureFrame(frame);
  };
  output.on("playbackFinished", () => {
    onText("", { endOfSegment: true });
  });
}
