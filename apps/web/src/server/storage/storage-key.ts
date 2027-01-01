/**
 * Whether `key` names one object and nothing else once it is part of a URL:
 * URL parsing resolves `..`, `%2e%2e` and `\`, and `?` opens a query.
 */
export function isPlainStorageKey(key: string) {
  return key.split("/").every((part) => /^[\w-][\w.-]*$/.test(part));
}

/**
 * Whether `key` is a plain object key below `prefix`. A key read from a URL or
 * from a column its owner can write is untrusted: a prefix test alone lets it
 * reach another object, or the bucket itself.
 */
export function isStorageKeyUnder(key: string, prefix: `${string}/`) {
  return key.startsWith(prefix) && isPlainStorageKey(key);
}
