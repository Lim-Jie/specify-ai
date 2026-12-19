import { extname } from "node:path";

/**
 * The URL of another entry of this service, which is `.ts` under tsx and `.js`
 * once built. `name` is relative to `src`.
 */
export function siblingModule(name: string) {
  return new URL(`./${name}${extname(import.meta.url)}`, import.meta.url);
}
