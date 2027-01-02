# Specify

Specify lets people review a website by talking to it. A developer adds one import to a staging site. A reviewer opens the staging link, chooses Talk to AI and speaks. The assistant looks around its own copy of the site, highlights what it thinks the reviewer means, reads a clear version of the request back, and saves it only after a yes.

Each saved comment has a screenshot with everything but the element blurred and darkened, how it is now and how it should be, the page it is about, and a badge for frontend, backend or both. Comments and conversations land in one dashboard, where developers and coding agents pick them up.

The assistant can also show a change before it is sent: another colour, a moved button, a whole new section. It appears on the assistant's copy of the page only. The AI view shows that copy full screen as soon as the conversation starts, where the reviewer can adjust the change by talking or with a colour picker. Buttons, links and forms work there as they do on the page. The comment then carries a picture of before and after and the exact values, marked as a suggestion.

The assistant runs on the AI provider you choose. On a server, each organization brings its own API key, for Claude, OpenAI, Gemini, Grok, Mistral, DeepSeek or another provider, and that provider bills it. On your own computer, it can also run on a Claude, ChatGPT or Grok subscription, which is for your own use only. See [Subscription terms](#subscription-terms).

To hear people, it needs a speech-to-text key, from Soniox, Deepgram or OpenAI. Its own voice needs none. Both are connected on the **Integrations** page, where a pop-up also asks for them the first time an owner or admin opens the dashboard.

## Quick start

You need Node.js 22.22.1 or newer, pnpm 10 and Docker. To run the assistant on your Claude subscription, sign in to Claude Code with `claude auth login` first.

```bash
pnpm install
pnpm dev:all
```

It opens on a tab with the dashboard address, a login, the address of a demo shop with a PIN for it, and how Claude is signed in. The dashboard, the voice agent and the demo shop each have their own tab for their log: press 1 to 4 to switch, and look for the red `!` that marks an error. Open the demo shop, type the PIN, press the button in the corner and choose Talk to AI. Ctrl+C stops it, and `pnpm dev:all:stop` stops the Docker services too.

## Set it up

Specify runs three ways, and the dashboard has a guide for each under **Settings > Developer docs**.

- **Cloud.** Use the hosted dashboard. Each organization saves its own API keys on the **Integrations** page.
- **Self-hosted.** Copy `.env.docker.example` to `.env`, fill it in and run `docker compose up -d --build`. Serve ports 3000 and 7880 over HTTPS through a reverse proxy, answer 404 for `/api/internal` there, have it set `X-Real-IP` and `X-Forwarded-For` to the visitor's address, which the rate limits count by, and open 7881/tcp and 7882/udp for the audio. Keep 8288 closed: it has no login. Each organization saves its own API keys on the Integrations page, or `ANTHROPIC_API_KEY` in `.env` serves every organization without one, billed to you. To connect GitHub, open Integrations with the first account that confirmed its email address, which is the administrator of the server, and create the server's GitHub App there.
- **Local.** Run `pnpm dev:all`, as above. With nothing else connected, the assistant uses Claude Code's sign-in on your computer, until you remove it on the Integrations page.

On each, create a project, turn the voice assistant on in its settings, and copy the snippet into your site's root layout. Then add a user and send them their invite: the site's address with `/?specify`, and a PIN. `apps/web/.env.example` and `apps/voice-agent/.env.example` explain each setting. Speaking runs on your machine. To listen, the assistant needs a speech-to-text key, saved on the Integrations page, or `STT_PROVIDER=local` for a small model on your machine.

### Update a self-hosted server

Back up first: each start applies the new version's database changes. The second line copies the uploaded files, and is not needed when they are kept in S3. The last one waits up to 8 minutes for open voice conversations to end.

```bash
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > specify-$(date +%F).dump
docker compose cp app:/data/storage ./storage-$(date +%F)
git pull
docker compose up -d --build
```

Specify hides the secret in a page address, such as a reset or an invite token, before it saves, shows or sends the address. What an earlier version saved keeps its secret in the database until you hide it there. The first command reports what it finds, the second hides it, which cannot be undone.

```bash
docker compose exec -w /app/packages/database app ./node_modules/.bin/tsx scripts/clean-page-secrets.ts
docker compose exec -w /app/packages/database app ./node_modules/.bin/tsx scripts/clean-page-secrets.ts --apply
```

From a checkout, run `pnpm --filter @workspace/db clean:page-secrets`.

It cannot reach the copies outside the database. A line that ends in "also in" names those of that feedback: a recording file in your storage, or an issue or a message in another service. Specify hides the secret when it serves the file, but your storage and your backups keep it whole. Emails and webhooks that were sent keep theirs too. The sure way to end a secret is to revoke it in the app it belongs to.

## Layout

| Path                      | What it is                                                                  |
| ------------------------- | --------------------------------------------------------------------------- |
| `apps/web`                | Dashboard and API (Next.js)                                                 |
| `apps/voice-agent`        | The assistant: LiveKit Agents, the Claude Agent SDK and the AI SDK          |
| `packages/assistant`      | The npm package `specify-ai`, also served by the dashboard as `/specify.js` |
| `packages/voice-protocol` | What the three parts above say to each other                                |
| `packages/database`       | Prisma schema and migrations                                                |
| `packages/widget*`        | The comment button and its versions for each framework                      |
| `packages/mcp`            | MCP server, so coding agents can read and resolve comments                  |
| `examples/staging-site`   | Tanah Ceramics, a made-up shop to try it on                                 |

## Subscription terms

A Claude subscription (Pro, Max or Ultra) is for its owner's own use, under Anthropic's [Consumer Terms](https://www.anthropic.com/legal/consumer-terms), [Usage Policy](https://www.anthropic.com/legal/aup) and [Claude Code legal and compliance terms](https://code.claude.com/docs/en/legal-and-compliance). Anthropic does not allow a product to route other people's requests through a subscription. A ChatGPT plan is used through OpenAI's [Sign in with ChatGPT](https://developers.openai.com/siwc) for apps that run on their user's own computer, and a Grok plan through xAI's own `grok` program, each under the terms of that provider. By running Specify on a subscription, you agree that:

- It runs only on a Specify on your own computer, for your own internal testing and review. It is never a production service.
- It never answers anyone else: not a client, not a reviewer you invited, not a teammate, and not a public site.
- Self-hosted and Cloud run on API keys only. Specify refuses a subscription there: the dashboard must be on localhost in development, and the voice agent must not run as a production build.

The provider's own terms come before this summary, and it may enforce them without notice.

## Licence

[AGPL-3.0](LICENSE). Everybody who uses Specify over a network must be offered its source. [NOTICE](NOTICE) lists the folders under MIT, which include the npm package `specify-ai`.
