/** Softer than the first is silence, and speech rarely passes the second. */
const QUIETEST_DB = -52;
const LOUDEST_DB = -14;

export type Meter = {
  /** How loud the voice is right now, 0 to 1 in equal steps for the ear. */
  read: () => number;
  stop: () => void;
};

/** Measures real audio for the assistant's face, in one audio context. */
export function createLevels() {
  let context: AudioContext | null = null;

  return {
    listen(track: MediaStreamTrack): Meter {
      context ??= new AudioContext();
      const source = context.createMediaStreamSource(new MediaStream([track]));
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);

      return {
        read() {
          analyser.getFloatTimeDomainData(samples);
          const power = samples.reduce((sum, at) => sum + at * at, 0);
          const decibels = 10 * Math.log10(power / samples.length || 1e-9);
          const share = (decibels - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB);
          return Math.min(Math.max(share, 0), 1);
        },
        stop: () => source.disconnect(),
      };
    },
    /** A context made before the first press starts suspended. */
    resume() {
      if (context?.state === "suspended") void context.resume();
    },
    close() {
      void context?.close();
      context = null;
    },
  };
}
