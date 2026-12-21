type BoardReviewer = { id: string; name: string; colorSlot: number | null };

/** Everyone behind the Feedback on the Task board, once each, by name. */
export function listBoardReviewers(
  feedback: readonly { status: string; reviewer: BoardReviewer }[],
): BoardReviewer[] {
  const byId = new Map<string, BoardReviewer>();
  for (const { status, reviewer } of feedback) {
    // Closed Feedback is in the archive, not on the board.
    if (status !== "closed") byId.set(reviewer.id, reviewer);
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}
