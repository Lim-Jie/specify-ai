import { REFERRER_POLICY } from "@workspace/widget-core";

/**
 * Inserts a classic script once, carrying the inserting script's nonce so a
 * nonce-only policy lets it run, and reads what it left on the window.
 */
export function createScriptLoader<Module>(
  src: string,
  nonce: string,
  globalName: string,
): () => Promise<Module> {
  let pending: Promise<Module> | null = null;
  return () => {
    pending ??= new Promise<Module>((resolve, reject) => {
      const script = document.createElement("script");
      script.referrerPolicy = REFERRER_POLICY;
      script.src = src;
      script.async = true;
      if (nonce) script.nonce = nonce;
      script.addEventListener("load", () => {
        const module = Reflect.get(window, globalName) as Module | undefined;
        if (module) resolve(module);
        else reject(new Error(`${src} did not run.`));
      });
      script.addEventListener("error", () => {
        // Cleared so a press after a network failure tries again.
        pending = null;
        script.remove();
        reject(new Error(`${src} could not be loaded.`));
      });
      document.head.appendChild(script);
    });
    return pending;
  };
}
