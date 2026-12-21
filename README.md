# Specify

Specify lets people review a website by talking to it. A developer adds one import to a staging site. A reviewer opens the staging link, chooses Speak with AI and speaks. The assistant, Claude, looks around its own copy of the site, highlights what it thinks the reviewer means, reads a clear version of the request back, and saves it only after a yes.

Each saved comment has a screenshot with everything but the element blurred and darkened, how it is now and how it should be, the page it is about, and a badge for frontend, backend or both. Comments and conversations land in one dashboard, where developers and coding agents pick them up.

The assistant can also show a change before it is sent: another colour, a moved button, a whole new section. It appears on the assistant's copy of the page only. The Spectator view shows that copy full screen, where the reviewer can adjust the change by talking or with a colour picker. The comment then carries a picture of before and after and the exact values, marked as a suggestion.

Specify is a fork of [Faster Fixes](https://github.com/manucoffin/faster-fixes), which provides the dashboard, the click-to-comment widget and the MCP server. The voice assistant is new here.

This is the internal version. It runs on its owner's Claude subscription, which is not for use by clients.

## Quick start

You need Node.js 22 or newer, pnpm 10 and Docker.

```bash
pnpm install
pnpm dev:all
```

It opens on a tab with the dashboard address, a login, and the address of a demo shop with a PIN for it. The dashboard, the voice agent and the demo shop each have their own tab for their log: press 1 to 4 to switch, and look for the red `!` that marks an error. Open the demo shop, type the PIN, press the button in the corner and choose Speak with AI. Ctrl+C stops it, and `pnpm dev:all:stop` stops the Docker services too.

## Set it up

- **Claude.** Run `claude setup-token`, then paste the token in the dashboard under **Admin**, **Voice assistant**. On a machine where Claude Code is already signed in, local work needs no token.
- **A site.** Create a project with the staging site's hostname, turn the voice assistant on in its settings, and copy the snippet into the site's root layout. Then add a user and send them their invite: the site's address with `/?specify`, and a PIN.
- **Settings.** `apps/web/.env.example` and `apps/voice-agent/.env.example` explain each one. Without a speech key, listening and speaking run on your machine.
- **A server.** Copy `.env.docker.example` to `.env`, fill it in and run `docker compose up -d --build`. Serve ports 3000 and 7880 over HTTPS through a reverse proxy, answer 404 for `/api/internal` there, and open 7881/tcp and 7882/udp for the audio. Keep 8288 closed: it has no login.

## Layout

| Path                      | What it is                                                                  |
| ------------------------- | --------------------------------------------------------------------------- |
| `apps/web`                | Dashboard and API (Next.js)                                                 |
| `apps/voice-agent`        | The assistant: LiveKit Agents and the Claude Agent SDK                      |
| `packages/assistant`      | The npm package `specify-ai`, also served by the dashboard as `/specify.js` |
| `packages/voice-protocol` | What the three parts above say to each other                                |
| `packages/database`       | Prisma schema and migrations                                                |
| `packages/widget*`        | The Faster Fixes comment widget and its framework versions                  |
| `packages/mcp`            | MCP server, so coding agents can read and resolve comments                  |
| `examples/staging-site`   | Tanah Ceramics, a made-up shop to try it on                                 |

## Updates from Faster Fixes

```bash
git remote add upstream https://github.com/manucoffin/faster-fixes.git
git fetch upstream
git merge upstream/main
pnpm install
pnpm --filter @workspace/db migrate:dev
```

The first line is needed once per clone. Conflicts are most likely in this file, `docker-compose.yml`, `Dockerfile`, `packages/database/schema/project.prisma` and `pnpm-lock.yaml`.

This repository leaves out the `docs` folder and `CONTEXT.md` of Faster Fixes. If a merge brings them back, run `git rm -r --cached --ignore-unmatch docs CONTEXT.md` before you commit it.

## Licence

[AGPL-3.0](LICENSE), as Faster Fixes is. Credit for the original work goes to [Manuel Coffin](https://github.com/manucoffin) and the Faster Fixes contributors. Under section 13 of the licence, people who use a modified version over a network must be offered its source.

The packages taken from Faster Fixes under MIT keep that licence: `packages/widget*` and `packages/mcp`.

`packages/assistant`, the npm package `specify-ai`, is MIT too, with the part of `packages/voice-protocol` inside its build. [Its licence notes](packages/assistant/THIRD_PARTY_LICENSES.md) name the other projects it contains.

Comments in the inherited code that name an ADR or `CONTEXT.md` refer to the [Faster Fixes documentation](https://github.com/manucoffin/faster-fixes/tree/main/docs).
