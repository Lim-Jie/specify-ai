export type TicketFilterOption<T extends string> = {
  label: string;
  /** Several for an option that stands for a group of others. */
  values: T[];
};

/** The filter after a press: all of an option's values, or none of them. */
export function toggleFilterOption<T extends string>(
  chosen: T[],
  { values }: TicketFilterOption<T>,
): T[] {
  const others = chosen.filter((value) => !values.includes(value));
  const isChosen = values.every((value) => chosen.includes(value));
  return isChosen ? others : [...others, ...values];
}

/**
 * What a filter's button names, in the order of `options`. A group that is
 * chosen whole stands in for the options inside it, which come after it.
 */
export function listChosenLabels<T extends string>(
  options: TicketFilterOption<T>[],
  chosen: T[],
): string[] {
  let left = chosen;
  const labels: string[] = [];
  for (const { label, values } of options) {
    if (values.every((value) => left.includes(value))) {
      labels.push(label);
      left = left.filter((value) => !values.includes(value));
    }
  }
  // Such as a Member who has left, in an address that was kept.
  return [...labels, ...left.map(() => "Unknown")];
}
