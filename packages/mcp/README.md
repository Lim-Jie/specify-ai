# @workspace/mcp

Lets an AI coding agent read the comments people leave on a site, and mark them as done.

## Prerequisites

1. **API token** — Integrations → API tokens → Create token
2. **Project ID** — Project Settings > the `proj_...` identifier

## Set it up

Build it once, from the root of this repository:

```bash
pnpm turbo run build --filter=@workspace/mcp
```

Then add it to your coding agent. In Claude Code, from the root of your project:

```bash
claude mcp add specify \
  --env SPECIFY_URL=https://your-dashboard.example.com \
  --env SPECIFY_TOKEN=specify_agent_xxx \
  --env SPECIFY_PROJECT=proj_xxx \
  -- node /path/to/this/repository/packages/mcp/dist/index.mjs
```

This uses Claude Code's default local scope, which keeps the token in your own `~/.claude.json`. Leave out `--scope project`: it writes the token to `.mcp.json` in the project, a file meant to be committed.

In an editor that reads a JSON file, such as Cursor (`.cursor/mcp.json`), add it as below, then add that file to your `.gitignore` so the token is never committed:

```json
{
  "mcpServers": {
    "specify": {
      "command": "node",
      "args": ["/path/to/this/repository/packages/mcp/dist/index.mjs"],
      "env": {
        "SPECIFY_URL": "https://your-dashboard.example.com",
        "SPECIFY_TOKEN": "specify_agent_your_token_here",
        "SPECIFY_PROJECT": "proj_your_project_id"
      }
    }
  }
}
```

## Usage

After configuring, ask your agent:

- "Check for new feedback"
- "Get all open feedback and fix them"
- "Show me everything about feedback abc123"
- "Mark feedback abc123 as resolved"
- "Fix ACM-12 and open a pull request"
- "Create a Jira ticket for ACM-12"

Or set up a scheduled task to fetch and fix feedback automatically.

### How the agent keeps the team informed

The server tells the agent, when it connects and again in each tool's description, to move an item through its phases as it works on it:

1. It is asked to work on a `new` item: it sets `approved`. Your request is the acceptance. `partially_approved`, `rejected` and `closed` stay your decision, and it does not work on a rejected item unless told to.
2. It starts: `in_progress`.
3. The pull request exists, or the problem is fixed: it attaches the pull request to the item and sets `resolved`. Work that stops half way stays `in_progress`.

Each pull request it opens and each Jira ticket it creates is attached to the item. It leaves the items it was not asked about alone.

### Example session: feedback on a video

1. "Which videos have open feedback?" The agent calls `list_videos` and finds "Homepage walkthrough v1" with id `d4f0a2c1-…`.
2. "List the feedback on that video." The agent calls `list_feedbacks` with `video_id: "d4f0a2c1-…"`. Each item names the time ("At 00:12.340") and the position on the frame ("Point at 42%, 61%").
3. "Mark the logo comment as in progress." The agent calls `update_feedback_status` with the Feedback id and `status: "in_progress"`.

## Tools

### `get_project`

Get the project's name and the tools it uses, so the agent opens a pull request or creates a ticket in the right place. Takes no parameters: the project comes from `SPECIFY_PROJECT`. Returns JSON, with `null` for each tool the project is not connected to:

```json
{
  "id": "proj_xxx",
  "name": "Acme",
  "integrations": {
    "github": {
      "repository": "acme/web",
      "url": "https://github.com/acme/web",
      "createsIssues": false
    },
    "jira": {
      "projectKey": "PAY",
      "projectName": "Payments",
      "siteUrl": "https://acme.atlassian.net",
      "createsIssues": true
    },
    "linear": null,
    "trello": null,
    "slack": { "channelName": "feedback" }
  }
}
```

`createsIssues` says whether Specify is set to open an issue there for each new item. The answer holds names and addresses only, never a token or an account. The tool calls `GET /api/v1/agent/project?project=<project_id>` and needs the **Read feedbacks** permission.

### `list_feedbacks`

List feedback items for your project. Returns page URL, CSS selector, click coordinates, component tree, browser info, and screenshot. Feedback left on a video carries a `videoId` and a `selection` instead of the page fields: `startMs`, `endMs` (null for an instant), and a `point` or `area` in normalized 0..1 frame coordinates (both null when the reviewer marked time only).

| Parameter      | Type   | Required | Description                                                                                      |
| -------------- | ------ | -------- | ------------------------------------------------------------------------------------------------ |
| `status`       | string | No       | Filter: `new`, `approved`, `partially_approved`, `rejected`, `in_progress`, `resolved`, `closed` |
| `request_type` | string | No       | Filter: `frontend`, `backend`, `both`                                                            |
| `page_url`     | string | No       | Filter by the page where feedback was left                                                       |
| `video_id`     | string | No       | Filter by a video id from `list_videos`. Cannot be combined with `page_url`.                     |
| `format`       | string | No       | `markdown` (default) or `json`                                                                   |

With `video_id` and `format: json`, the response opens with a `video` block (`id`, `title`, `filename`, `durationMs`, `width`, `height`) so normalized coordinates can be converted to pixels. Screenshot URLs expire after one hour.

A feedback item with suggested changes lists their exact values and links the page before and after them. They are what the reviewer liked when it was tried on a copy of the page: a recommendation, not finished code.

A feedback item with a Recording carries one Recording line with its duration and, once `get_feedback` has read it, its number of steps. The listing never carries the timeline.

### `get_feedback`

Get one feedback item in full: its markdown and its screenshot as an image. When the item has a Recording, a Timeline section takes the place of Diagnostics: what the reviewer did before submitting (clicks, typing, navigations, scrolling), merged in time order with the console logs and network requests, ending with the selected element. Typed values are never captured.

| Parameter     | Type   | Required | Description                                                              |
| ------------- | ------ | -------- | ------------------------------------------------------------------------ |
| `feedback_id` | string | Yes      | The feedback ID from `list_feedbacks`, or its ticket ID such as `ACM-12` |

When the screenshot cannot be downloaded or is larger than 3 MB, only the markdown is returned, with the screenshot's link.

An item with suggested changes returns two images, the page before and after them.

### `list_videos`

List the project's videos that are ready for review, newest first. Takes no parameters: the project comes from `SPECIFY_PROJECT`. Returns JSON:

```json
{
  "videos": [
    {
      "id": "d4f0a2c1-7e3b-4b7a-9a1e-2c5f8e9d1b23",
      "title": "Homepage walkthrough v1",
      "filename": "homepage-walkthrough.mp4",
      "durationMs": 94200,
      "width": 1920,
      "height": 1080,
      "annotationsOpen": true,
      "openFeedbackCount": 2,
      "createdAt": "2026-11-04T09:00:00.000Z"
    }
  ],
  "count": 1
}
```

The video file itself is never returned.

### `update_feedback_status`

Update the status of a feedback item. The agent sets `approved` when you ask it to work on a `new` item, then `in_progress`, then `resolved`. `partially_approved`, `rejected` and `closed` are the team's decision, which the reviewer reads: it sets one only when asked.

| Parameter     | Type   | Required | Description                                                                                 |
| ------------- | ------ | -------- | ------------------------------------------------------------------------------------------- |
| `feedback_id` | string | Yes      | The feedback ID, or its ticket ID such as `ACM-12`                                          |
| `status`      | string | Yes      | `new`, `approved`, `partially_approved`, `rejected`, `in_progress`, `resolved`, or `closed` |

### `link_feedback`

Attach a GitHub issue or pull request, or a Jira ticket, to a feedback item. The team opens it from the GitHub or Jira icon on the comment, whatever its status, and can remove it in the comment's panel.

| Parameter     | Type   | Required | Description                                                                                                                                  |
| ------------- | ------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `feedback_id` | string | Yes      | The feedback ID, or its ticket ID such as `ACM-12`                                                                                           |
| `url`         | string | Yes      | The issue or pull request, such as `https://github.com/acme/web/pull/12`, or the ticket, such as `https://acme.atlassian.net/browse/PAY-12`. |

A Jira ticket is accepted on any `*.atlassian.net` site, and on the site your organization connected to Specify when it has a domain of its own. Every other address is refused.

An item holds up to 20 links, and linking the same one again changes nothing. The token needs the **Link feedback to GitHub and Jira** permission. It was named **Link feedback to GitHub** before, and tokens that have it can link Jira tickets too. Tokens created before it existed do not have it, so create a new one.

The tool calls `POST /api/v1/agent/feedbacks/<feedback_id>/links` with the body `{ "url": "..." }`, which a script can call with the same token.

### `create_feedbacks`

Create one or many feedback items. Designed for migrating from BugHerd, Marker.io, Userback, Usersnap, and similar tools — feed the agent a CSV or JSON export and it will populate Specify. The batch is atomic, and integrations (e.g. GitHub issue creation) are intentionally skipped so an import does not fan out into hundreds of issues.

| Parameter       | Type   | Required | Description                                                                                                                            |
| --------------- | ------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `feedbacks`     | array  | Yes      | Up to 100 feedback items per call. See item shape below.                                                                               |
| `reviewer_name` | string | No       | Name of the reviewer to attribute imports to. Each import gets a reviewer of its own under this name. Defaults to "Imported feedback". |
| `source`        | string | No       | Origin tool tag (e.g. `bugherd`, `marker.io`). Stamped into each item's metadata.                                                      |

Each feedback item:

| Field             | Type   | Required | Description                                                                                            |
| ----------------- | ------ | -------- | ------------------------------------------------------------------------------------------------------ |
| `comment`         | string | Yes      | Bug description / feedback text.                                                                       |
| `pageUrl`         | string | Yes      | Page URL where the feedback was originally left.                                                       |
| `status`          | string | No       | `new` (default), `approved`, `partially_approved`, `rejected`, `in_progress`, `resolved`, or `closed`. |
| `requestType`     | string | No       | `frontend`, `backend` or `both`.                                                                       |
| `originalRequest` | string | No       | The reviewer's own words, when the comment was rewritten.                                              |
| `currentState`    | string | No       | How it is now, where `comment` says how it should be.                                                  |
| `selector`        | string | No       | CSS selector of the targeted element.                                                                  |
| `clickX`          | number | No       | Click X coordinate (px).                                                                               |
| `clickY`          | number | No       | Click Y coordinate (px).                                                                               |
| `browserName`     | string | No       | Browser name from the original report.                                                                 |
| `browserVersion`  | string | No       | Browser version.                                                                                       |
| `os`              | string | No       | Operating system.                                                                                      |
| `viewportWidth`   | number | No       | Viewport width (px).                                                                                   |
| `viewportHeight`  | number | No       | Viewport height (px).                                                                                  |
| `createdAt`       | string | No       | ISO 8601 timestamp. Preserves the original report date during migration.                               |
| `metadata`        | object | No       | Arbitrary key/value pairs (e.g. `{ "originalId": "bh-12345" }`).                                       |

## Updating

After an update of this repository, build the server again and restart your coding agent. Keep the dashboard on the same version: a tool the dashboard does not know yet answers with an error that says so.

## Environment variables

| Variable          | Required | Description                                   |
| ----------------- | -------- | --------------------------------------------- |
| `SPECIFY_TOKEN`   | Yes      | API token from Integrations → API tokens      |
| `SPECIFY_PROJECT` | Yes      | Project ID (`proj_...`) from Project Settings |
| `SPECIFY_URL`     | Yes      | Where your dashboard runs                     |

## Security

- The API token is scoped to your organization. Each capability (read, update status, link, create) is a separate permission you grant when creating the token — leave any unchecked to lock the agent out of that operation.
- No delete or admin operations are available.
- Tokens can be revoked instantly from the dashboard.
- All API calls are rate-limited, and bulk creates are capped at 100 items per call and stop at your plan's feedback limit.

## License

[MIT](./LICENSE)
