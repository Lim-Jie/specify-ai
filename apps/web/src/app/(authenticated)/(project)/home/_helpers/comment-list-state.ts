/** How many comments the list shows until it is asked for all of them. */
const SHOWN_AT_FIRST = 20;

export type CommentListState = {
  /** Whether "Show all" was pressed. */
  isExpanded: boolean;
  selectedIds: Set<string>;
};

/** The rows on screen, out of those that match the filter and the search. */
export function getShownComments<T>(matching: T[], isExpanded: boolean): T[] {
  return isExpanded ? matching : matching.slice(0, SHOWN_AT_FIRST);
}

/**
 * Unselects every row that is not on screen, so a change never reaches a
 * comment the person cannot see. Answers the same state when there is none.
 */
export function unselectHidden(
  state: CommentListState,
  shownIds: string[],
): CommentListState {
  const kept = shownIds.filter((id) => state.selectedIds.has(id));
  if (kept.length === state.selectedIds.size) return state;
  return { ...state, selectedIds: new Set(kept) };
}

export function toggleComment(
  state: CommentListState,
  id: string,
): CommentListState {
  const selectedIds = new Set(state.selectedIds);
  if (!selectedIds.delete(id)) selectedIds.add(id);
  return { ...state, selectedIds };
}

/**
 * Selects only the matching comments that have one of `statuses`. Opens the
 * full list when some are behind "Show all", so all of them are on screen.
 */
export function selectCommentsByStatus(
  state: CommentListState,
  matching: { id: string; status: string }[],
  statuses: string[],
): CommentListState {
  return {
    isExpanded: state.isExpanded || matching.length > SHOWN_AT_FIRST,
    selectedIds: new Set(
      matching
        .filter((item) => statuses.includes(item.status))
        .map((item) => item.id),
    ),
  };
}
