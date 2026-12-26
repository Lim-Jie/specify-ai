import { FeedbackStatusEnum } from "@/app/_domains/feedback";

type SliceByStatusInput = {
  counts: { status: string; count: number }[];
  order: "asc" | "desc";
  skip: number;
  take: number;
};

/**
 * Which rows of each status make up one page of a list ordered by status. The
 * database would order the stored words by alphabet, not from New to Archived.
 */
export function sliceByStatus({
  counts,
  order,
  skip,
  take,
}: SliceByStatusInput) {
  const statuses: string[] = FeedbackStatusEnum.options;
  const ordered = [...counts].sort(
    (a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status),
  );
  if (order === "desc") ordered.reverse();

  const slices: { status: string; skip: number; take: number }[] = [];
  let start = 0;
  for (const { status, count } of ordered) {
    const from = Math.max(skip - start, 0);
    const to = Math.min(skip + take - start, count);
    if (to > from) slices.push({ status, skip: from, take: to - from });
    start += count;
  }
  return slices;
}
