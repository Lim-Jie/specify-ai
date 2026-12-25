/**
 * For the build, not the widget: leaves the indentation and comments out of the
 * styles a module declares as `..._CSS`, since the script carries them as text.
 * Quoted values and `url()` stay as they are written, and so does everything
 * that is not declared that way.
 */
export function shrinkStyles(code: string) {
  return code.replace(/_CSS = `[^`]*`/g, (styles) =>
    styles.replace(
      /("[^"]*"|'[^']*'|url\([^"')]*\))|(?:\s|\/\*.*?\*\/)+/gs,
      (_, kept?: string) => kept ?? " ",
    ),
  );
}
