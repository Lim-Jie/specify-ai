export type LivekitConfig = {
  /** Where this server calls LiveKit's API, over HTTP. */
  apiHost: string;
  /** Where browsers connect, over WebSocket. */
  publicUrl: string;
  apiKey: string;
  apiSecret: string;
};

/** Whether this server can hold a voice conversation at all. */
export function isVoiceConfigured() {
  return (
    getLivekitConfig() !== null && Boolean(process.env.VOICE_SERVICE_SECRET)
  );
}

/** Read on every call, never at module load. Null when a setting is missing. */
export function getLivekitConfig(): LivekitConfig | null {
  const {
    LIVEKIT_URL: url,
    LIVEKIT_PUBLIC_URL: publicUrl,
    LIVEKIT_API_KEY: apiKey,
    LIVEKIT_API_SECRET: apiSecret,
  } = process.env;
  if (!url || !apiKey || !apiSecret) return null;

  return {
    // `ws:` becomes `http:`, and `wss:` becomes `https:`.
    apiHost: url.replace(/^ws/, "http"),
    // A compose file passes an unset variable on as an empty one.
    publicUrl: publicUrl === "" ? url : (publicUrl ?? url),
    apiKey,
    apiSecret,
  };
}
