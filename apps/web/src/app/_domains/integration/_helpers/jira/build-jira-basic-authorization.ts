/** The header Atlassian documents for an API token: the account's email and it. */
export function buildJiraBasicAuthorization({
  email,
  apiToken,
}: {
  email: string;
  apiToken: string;
}): string {
  return `Basic ${Buffer.from(`${email}:${apiToken}`, "utf8").toString("base64")}`;
}
