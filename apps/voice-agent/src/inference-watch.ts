const CHECK_MS = 2_000;
/** How LiveKit's health check puts it. */
const GONE = "inference process not running";

type Watch = {
  /** The health check of this service. */
  url: string;
  everyMs?: number;
  onGone: () => void;
};

/**
 * LiveKit starts the process that holds the voice once. When it dies, as it
 * does after the machine slept, the service goes on without a voice for good.
 * The health check answers only once that process has started (the test holds
 * LiveKit to it), so a process it misses has died, also when no check ever
 * found it running.
 * Returns what stops the watch.
 */
export function watchInference({ url, everyMs = CHECK_MS, onGone }: Watch) {
  let hasStopped = false;
  const stop = () => {
    hasStopped = true;
    clearInterval(timer);
  };
  const check = async () => {
    const health = await readHealth(url);
    if (health !== GONE || hasStopped) return;
    stop();
    onGone();
  };
  const timer = setInterval(() => void check(), everyMs);
  timer.unref();
  return stop;
}

async function readHealth(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
    return await response.text();
  } catch {
    return null;
  }
}
