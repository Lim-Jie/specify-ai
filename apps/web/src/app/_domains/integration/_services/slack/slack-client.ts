import { z } from "zod";

import { IntegrationConfigurationError } from "../integration-configuration-error";
import { SlackRequestError } from "./slack-request-error";

const SLACK_API_URL = "https://slack.com/api";
const REQUEST_TIMEOUT_MS = 10_000;

export const SLACK_OAUTH_SCOPES = "chat:write,chat:write.public,channels:read";

// Slack returns HTTP 200 even on logical failures; the real status is in `ok`.
const SlackAnswer = z.looseObject({
  ok: z.boolean(),
  error: z.string().optional(),
});

type SlackRequest = {
  botToken?: string;
  /** Sent in the address: a method that reads takes no JSON body. */
  query?: Record<string, string>;
  body?: URLSearchParams | Record<string, unknown>;
  hasTimeLimit?: boolean;
};

async function callSlack<Schema extends z.ZodType>(
  method: string,
  { botToken, query, body, hasTimeLimit = true }: SlackRequest,
  schema: Schema,
): Promise<{ data: z.infer<Schema>; headers: Headers }> {
  const url = new URL(`${SLACK_API_URL}/${method}`);
  for (const [name, value] of Object.entries(query ?? {})) {
    url.searchParams.set(name, value);
  }

  const headers = new Headers();
  if (botToken) headers.set("Authorization", `Bearer ${botToken}`);
  // `fetch` names the type of a form itself.
  const isForm = body instanceof URLSearchParams;
  if (body && !isForm) {
    headers.set("Content-Type", "application/json; charset=utf-8");
  }

  let response: Response;
  let answer: z.infer<typeof SlackAnswer>;
  try {
    response = await fetch(url, {
      method: query ? "GET" : "POST",
      headers,
      body: body && !isForm ? JSON.stringify(body) : body,
      signal: hasTimeLimit
        ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        : undefined,
    });
    answer = SlackAnswer.parse(await response.json());
  } catch (cause) {
    throw new SlackRequestError(`Slack ${method} gave no usable answer.`, {
      code: null,
      cause,
    });
  }

  if (!answer.ok) {
    const code = answer.error ?? "unknown_error";
    const retryAfter = Number(response.headers.get("retry-after"));
    throw new SlackRequestError(`Slack ${method} failed: ${code}`, {
      code,
      retryAfterSeconds: retryAfter > 0 ? retryAfter : undefined,
    });
  }

  const data = schema.safeParse(answer);
  if (!data.success) {
    throw new SlackRequestError(
      `Slack ${method} answered without a required field.`,
      { code: null, cause: data.error },
    );
  }
  return { data: data.data, headers: response.headers };
}

type ExchangeOAuthCodeParams = {
  code: string;
  redirectUri: string;
};

/** What a workspace grants, through OAuth or a pasted token: the workspace it
 * is for, and the bot identity the app posts with. */
export type SlackGrant = {
  botToken: string;
  botUserId: string;
  scope: string;
  teamId: string;
  teamName: string;
};

const OAuthAccess = z.object({
  access_token: z.string().min(1),
  bot_user_id: z.string().min(1),
  scope: z.string().min(1),
  team: z.object({ id: z.string().min(1), name: z.string().min(1) }),
});

export async function exchangeOAuthCode({
  code,
  redirectUri,
}: ExchangeOAuthCodeParams): Promise<SlackGrant> {
  const clientId = process.env.SLACK_CLIENT_ID;
  const clientSecret = process.env.SLACK_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new IntegrationConfigurationError(
      "SLACK_CLIENT_ID / SLACK_CLIENT_SECRET are not set.",
    );
  }

  const { data } = await callSlack(
    "oauth.v2.access",
    {
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    },
    OAuthAccess,
  );

  return {
    botToken: data.access_token,
    botUserId: data.bot_user_id,
    scope: data.scope,
    teamId: data.team.id,
    teamName: data.team.name,
  };
}

const TokenIdentity = z.object({
  team: z.string().min(1),
  team_id: z.string().min(1),
  user_id: z.string().min(1),
});

/** Asks Slack whose token this is, and which permissions it carries. */
export async function getTokenGrant(botToken: string): Promise<SlackGrant> {
  const { data, headers } = await callSlack(
    "auth.test",
    { botToken },
    TokenIdentity,
  );

  return {
    botToken,
    botUserId: data.user_id,
    scope: headers.get("x-oauth-scopes") ?? "",
    teamId: data.team_id,
    teamName: data.team,
  };
}

/** Ends the token at Slack: no copy of it works afterwards. */
export async function revokeBotToken(botToken: string): Promise<void> {
  await callSlack("auth.revoke", { botToken }, z.object({}));
}

// Slack asks for fewer than 1000 a page. Three pages keep a workspace with many
// channels from stalling the call; a channel past them is reached by its link.
const CHANNELS_PER_PAGE = 999;
const MAX_CHANNEL_PAGES = 3;

const ChannelPage = z.object({
  channels: z.array(z.object({ id: z.string(), name: z.string() })),
  response_metadata: z
    .object({ next_cursor: z.string().optional() })
    .optional(),
});

type ListChannelsParams = {
  botToken: string;
  /** Needs the `groups:read` permission: Slack refuses the call without it. */
  includePrivate: boolean;
};

export async function listChannels({
  botToken,
  includePrivate,
}: ListChannelsParams) {
  const channels: { id: string; name: string }[] = [];
  let cursor = "";

  for (let page = 0; page < MAX_CHANNEL_PAGES; page += 1) {
    const { data } = await callSlack(
      "conversations.list",
      {
        botToken,
        query: {
          types: includePrivate
            ? "public_channel,private_channel"
            : "public_channel",
          exclude_archived: "true",
          limit: String(CHANNELS_PER_PAGE),
          ...(cursor && { cursor }),
        },
      },
      ChannelPage,
    );

    channels.push(...data.channels);
    // Slack marks the last page with an empty `next_cursor`.
    cursor = data.response_metadata?.next_cursor ?? "";
    if (!cursor) break;
  }

  return { channels, isComplete: cursor === "" };
}

const ChannelInfo = z.object({
  channel: z.object({
    id: z.string(),
    // A direct message has none.
    name: z.string().optional(),
    is_archived: z.boolean().optional(),
  }),
});

type GetChannelParams = {
  botToken: string;
  channelId: string;
};

/** Slack finds a private channel only once the app was invited to it. */
export async function getChannel({ botToken, channelId }: GetChannelParams) {
  const { data } = await callSlack(
    "conversations.info",
    { botToken, query: { channel: channelId } },
    ChannelInfo,
  );
  const { id, name, is_archived: isArchived = false } = data.channel;

  return { id, name, isArchived };
}

// Block Kit blocks are loosely typed; we model only the structures our builders
// emit rather than depending on the full Block Kit type surface.
export type SlackBlock = Record<string, unknown>;

type PostMessageParams = {
  botToken: string;
  channel: string;
  /** Left out for a message of text alone. An update then removes them. */
  blocks?: SlackBlock[];
  text: string;
};

const PostedMessage = z.object({
  ts: z.string().min(1),
  channel: z.string().min(1),
});

export async function postMessage({
  botToken,
  ...message
}: PostMessageParams): Promise<{ ts: string; channel: string }> {
  const { data } = await callSlack(
    "chat.postMessage",
    // A post is left to finish: giving up on one that Slack completes would
    // make the retry post the message twice.
    { botToken, body: message, hasTimeLimit: false },
    PostedMessage,
  );
  return data;
}

type UpdateMessageParams = PostMessageParams & { ts: string };

export async function updateMessage({
  botToken,
  ...message
}: UpdateMessageParams): Promise<void> {
  await callSlack("chat.update", { botToken, body: message }, z.object({}));
}
