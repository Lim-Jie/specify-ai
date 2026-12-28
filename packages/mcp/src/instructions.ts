/**
 * What the server tells a client when it connects. Some clients drop it, so the
 * tools' own descriptions repeat the part that concerns each of them.
 */
export const INSTRUCTIONS = `Specify holds the feedback people leave on a site or a video. The team follows your work by the status of each item, so keep it current as you go, and never touch an item you were not asked about.

1. The user asks for work on a "new" item: set it to "approved", since the request is its acceptance. "partially_approved" and "rejected" are the team's decision: set them only when the user says so. Do not work on a "rejected" item unless told to.
2. You start: set it to "in_progress".
3. The pull request (merge request) exists, or the problem is fixed: attach the pull request with link_feedback and set the item to "resolved". This matters most, never leave it out. If you stop half way, leave it "in_progress" and say so.

Attach every Jira ticket you create for an item with link_feedback too. Before you open a pull request or a ticket, call get_project once: it names the GitHub repository, the Jira project and the other tools this project uses.`;
