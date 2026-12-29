/** Whether this server has the OAuth client that the Trello consent screen needs. */
export function isTrelloOAuthConfigured(): boolean {
  return Boolean(
    process.env.TRELLO_CLIENT_ID && process.env.TRELLO_CLIENT_SECRET,
  );
}
