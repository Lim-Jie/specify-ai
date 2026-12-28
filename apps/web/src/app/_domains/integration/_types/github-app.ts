/** What the server needs to act as its GitHub App. */
export type GitHubAppCredentials = {
  appId: string;
  privateKey: string;
  // Null when a server is set up to write Issues but not to connect accounts.
  clientId: string | null;
  clientSecret: string | null;
  // Null when GitHub sends this server no webhooks.
  webhookSecret: string | null;
};
