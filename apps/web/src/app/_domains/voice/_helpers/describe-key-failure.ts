type KeyFailureFacts = {
  failure: "refused" | "forbidden" | "not_found" | "no_answer";
  company: string;
  /** Whether it is an address of one's own rather than a known provider. */
  isOwnAddress?: boolean;
};

/** Why a key was not saved, and what to do. It never repeats the key. */
export function describeKeyFailure({
  failure,
  company,
  isOwnAddress = false,
}: KeyFailureFacts): string {
  if (failure === "refused") {
    return `${company} did not accept this key. Copy it again, or create a new one.`;
  }
  if (failure === "forbidden") {
    return `${company} knows this key, but does not let it list what it can use. Give it that permission, or create a key without restrictions.`;
  }
  if (failure === "not_found" && isOwnAddress) {
    return "The address answered, but lists no models. Check that it ends as its documentation says, often in /v1, or enter the name of a model.";
  }
  return `${company} did not answer, so nothing was saved. Try again in a moment.`;
}
