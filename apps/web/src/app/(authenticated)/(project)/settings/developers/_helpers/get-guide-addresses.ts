import { PRODUCT_ORIGIN } from "@/app/_constants/app";
import { isLocalhostOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";

/** Who runs the dashboard that a guide is about. */
export type Hosting = "cloud" | "self-hosted" | "local";

// Stand in for a server the reader has not set up yet, as in .env.docker.example.
const SELF_HOSTED_ORIGIN = "https://specify.example.com";
const SELF_HOSTED_VOICE = "wss://livekit.example.com";
// Where `pnpm dev:all` opens the dashboard and runs LiveKit.
const LOCAL_ORIGIN = "http://localhost:3100";
const LOCAL_VOICE = "ws://localhost:7880";
const CLOUD_VOICE = PRODUCT_ORIGIN.replace("https://", "wss://*.");

/** Who runs the dashboard at an origin, or null for the server render, which has none. */
export function getDashboardHosting(origin: string): Hosting | null {
  if (origin === "") return null;
  if (origin === PRODUCT_ORIGIN) return "cloud";
  return isLocalhostOrigin(origin) ? "local" : "self-hosted";
}

type GuideAddressesInput = {
  hosting: Hosting;
  /** The origin of the dashboard showing the guide, empty in the server render. */
  instanceOrigin: string;
  /** Where browsers reach this dashboard's voice server, if it has one. */
  voiceUrl: string | null;
};

/**
 * The addresses of the dashboard and of its voice server that a guide puts in
 * its code. A reader sees their own where the guide is about the dashboard they
 * are on, and a stand-in otherwise.
 */
export function getGuideAddresses({
  hosting,
  instanceOrigin,
  voiceUrl,
}: GuideAddressesInput): { origin: string; voiceAddress: string | null } {
  const publicVoice =
    voiceUrl && !isLocalhostOrigin(voiceUrl) ? voiceUrl : null;
  switch (hosting) {
    case "cloud":
      return {
        origin: PRODUCT_ORIGIN,
        voiceAddress:
          instanceOrigin === PRODUCT_ORIGIN && publicVoice
            ? publicVoice
            : CLOUD_VOICE,
      };
    case "self-hosted":
      return getDashboardHosting(instanceOrigin) === "self-hosted"
        ? {
            origin: instanceOrigin,
            voiceAddress: publicVoice ?? SELF_HOSTED_VOICE,
          }
        : { origin: SELF_HOSTED_ORIGIN, voiceAddress: SELF_HOSTED_VOICE };
    case "local": {
      const isLocal = getDashboardHosting(instanceOrigin) === "local";
      return {
        origin: isLocal ? instanceOrigin : LOCAL_ORIGIN,
        voiceAddress: isLocal && voiceUrl ? voiceUrl : LOCAL_VOICE,
      };
    }
  }
}
