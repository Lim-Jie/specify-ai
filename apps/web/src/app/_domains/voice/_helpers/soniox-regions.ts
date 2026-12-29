import type { SpeechKey } from "@workspace/voice-protocol";

type SonioxRegion = NonNullable<SpeechKey["region"]>;

/** The regions of a Soniox project, whose keys work nowhere else. */
export const SONIOX_REGIONS: Record<
  SonioxRegion,
  { name: string; host: string }
> = {
  us: { name: "United States", host: "api.soniox.com" },
  eu: { name: "European Union", host: "api.eu.soniox.com" },
  jp: { name: "Japan", host: "api.jp.soniox.com" },
  in: { name: "India", host: "api.in.soniox.com" },
};
