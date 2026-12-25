/** Who reads a timeline: a Member in the dashboard, or a Reviewer. */
export type TimelineViewer =
  | { kind: "member"; userId: string }
  | { kind: "reviewer"; reviewerId: string | null };

/** Who writes a comment: a Member of the Organization, or a Reviewer. */
export type CommentAuthor =
  | { kind: "member"; userId: string }
  | { kind: "reviewer"; reviewerId: string };
