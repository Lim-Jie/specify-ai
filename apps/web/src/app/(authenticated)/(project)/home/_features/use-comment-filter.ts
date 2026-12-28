import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { COMMENT_FILTERS } from "../_helpers/comment-filter";

/**
 * What the list of comments is narrowed to, kept in the address, so the
 * phases above the list and the badges in it always say the same.
 */
export function useCommentFilter() {
  const [{ status: filter, q: search }, setView] = useQueryStates({
    status: parseAsStringLiteral(COMMENT_FILTERS),
    q: parseAsString.withDefault(""),
  });

  return {
    /** Null for every comment. */
    filter,
    setFilter: (next: typeof filter) => void setView({ status: next }),
    search,
    setSearch: (next: string) => void setView({ q: next === "" ? null : next }),
  };
}
