/**
 * A small Slack for the tests of the connection: it answers the few methods
 * that Specify calls as docs.slack.dev describes them, HTTP 200 with
 * `ok: false` on a refusal included, and keeps what was posted. It is a
 * `fetch`, so nothing in the app needs a setting that changes Slack's address.
 */

type DoubleChannel = {
  id: string;
  name: string;
  isPrivate?: boolean;
  isArchived?: boolean;
  /** Whether the app was invited. Slack hides a private channel until then. */
  isMember?: boolean;
};

type DoubleBlock = Record<string, unknown> & { type?: string };

type DoubleMessage = {
  channel: string;
  ts: string;
  botUserId: string;
  text: string;
  blocks: DoubleBlock[];
  isEdited: boolean;
};

type DoubleToken = {
  teamId: string;
  teamName: string;
  botUserId: string;
  scopes: string[];
  /** The error a token that stopped working is refused with. */
  refusedWith?: string;
};

type DoubleCall = {
  method: string;
  params: Record<string, unknown>;
};

const BOT_SCOPES = [
  "chat:write",
  "chat:write.public",
  "channels:read",
  "groups:read",
];

export function createSlackDouble() {
  const tokens = new Map<string, DoubleToken>();
  const codes = new Map<string, string>();
  const channels: DoubleChannel[] = [];
  const messages: DoubleMessage[] = [];
  const calls: DoubleCall[] = [];
  let rateLimit = { calls: 0, retryAfterSeconds: 0 };
  let isDown = false;
  let isRefusingBlocks = false;

  async function answer(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== "https://slack.com") {
      throw new TypeError(`The Slack double does not answer ${url.origin}.`);
    }
    if (isDown) throw new TypeError("fetch failed");

    const method = url.pathname.replace("/api/", "");
    const params = await readParams(request, url);
    calls.push({ method, params });

    if (rateLimit.calls > 0) {
      rateLimit.calls -= 1;
      return Response.json(
        { ok: false, error: "ratelimited" },
        {
          status: 429,
          headers: { "retry-after": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    if (method === "oauth.v2.access") return exchangeCode(params);

    const authorization = request.headers.get("authorization");
    if (!authorization) return refuse("not_authed");
    const token = tokens.get(authorization.replace("Bearer ", ""));
    if (!token) return refuse("invalid_auth");
    if (token.refusedWith) return refuse(token.refusedWith);

    switch (method) {
      case "auth.test":
        return Response.json(
          {
            ok: true,
            url: "https://acme.slack.com/",
            team: token.teamName,
            user: "specify",
            team_id: token.teamId,
            user_id: token.botUserId,
            bot_id: "B0FAKE",
          },
          { headers: { "x-oauth-scopes": token.scopes.join(",") } },
        );
      case "auth.revoke":
        token.refusedWith = "token_revoked";
        return Response.json({ ok: true, revoked: true });
      case "conversations.list":
        return listChannels(token, params);
      case "conversations.info":
        return readChannel(token, params);
      case "chat.postMessage":
        return postMessage(token, params);
      case "chat.update":
        return updateMessage(token, params);
      default:
        return refuse("unknown_method");
    }
  }

  function exchangeCode(params: Record<string, unknown>) {
    const botToken = codes.get(String(params.code));
    const token = botToken ? tokens.get(botToken) : undefined;
    if (!botToken || !token) return refuse("invalid_code");
    codes.delete(String(params.code));
    return Response.json({
      ok: true,
      access_token: botToken,
      token_type: "bot",
      scope: token.scopes.join(","),
      bot_user_id: token.botUserId,
      team: { id: token.teamId, name: token.teamName },
    });
  }

  function listChannels(token: DoubleToken, params: Record<string, unknown>) {
    const types =
      typeof params.types === "string"
        ? params.types.split(",")
        : ["public_channel"];
    const limit = Number(params.limit ?? 100);
    if (limit < 1 || limit > 999) return refuse("invalid_limit");
    if (!hasScopesFor(token, types)) return refuse("missing_scope");

    const start = Number(params.cursor ?? 0);
    const visible = channels.filter(
      (channel) =>
        types.includes(
          channel.isPrivate ? "private_channel" : "public_channel",
        ) &&
        isVisible(channel) &&
        !(params.exclude_archived === "true" && channel.isArchived),
    );
    const isLastPage = start + limit >= visible.length;
    return Response.json({
      ok: true,
      channels: visible.slice(start, start + limit).map(toSlackChannel),
      response_metadata: { next_cursor: isLastPage ? "" : `${start + limit}` },
    });
  }

  function readChannel(token: DoubleToken, params: Record<string, unknown>) {
    const channel = channels.find(({ id }) => id === params.channel);
    if (!channel || !isVisible(channel)) return refuse("channel_not_found");
    if (channel.isPrivate && !token.scopes.includes("groups:read")) {
      return refuse("missing_scope");
    }
    return Response.json({ ok: true, channel: toSlackChannel(channel) });
  }

  function postMessage(token: DoubleToken, params: Record<string, unknown>) {
    const channel = channels.find(({ id }) => id === params.channel);
    if (!channel || !isVisible(channel)) return refuse("channel_not_found");
    if (channel.isArchived) return refuse("is_archived");
    if (!channel.isMember && !token.scopes.includes("chat:write.public")) {
      return refuse("not_in_channel");
    }
    const blocks =
      isRefusingBlocks && params.blocks ? null : readBlocks(params);
    if (!blocks) return refuse("invalid_blocks");

    const message = {
      channel: channel.id,
      ts: `1798600000.${String(messages.length + 1).padStart(6, "0")}`,
      botUserId: token.botUserId,
      text: String(params.text),
      blocks,
      isEdited: false,
    };
    messages.push(message);
    return Response.json({
      ok: true,
      channel: message.channel,
      ts: message.ts,
    });
  }

  function updateMessage(token: DoubleToken, params: Record<string, unknown>) {
    if (!channels.some(({ id }) => id === params.channel)) {
      return refuse("channel_not_found");
    }
    const message = messages.find(
      ({ channel, ts }) => channel === params.channel && ts === params.ts,
    );
    if (!message) return refuse("message_not_found");
    if (message.botUserId !== token.botUserId) {
      return refuse("cant_update_message");
    }
    const blocks =
      isRefusingBlocks && params.blocks ? null : readBlocks(params);
    if (!blocks) return refuse("invalid_blocks");

    Object.assign(message, {
      text: String(params.text),
      blocks,
      isEdited: true,
    });
    return Response.json({
      ok: true,
      channel: message.channel,
      ts: message.ts,
    });
  }

  return {
    fetch: answer as typeof fetch,
    channels,
    messages,
    calls,
    addToken(botToken: string, token: Partial<DoubleToken> = {}) {
      tokens.set(botToken, {
        teamId: "T0ACME",
        teamName: "Acme",
        botUserId: "U0SPECIFY",
        scopes: BOT_SCOPES,
        ...token,
      });
    },
    addCode(code: string, botToken: string) {
      codes.set(code, botToken);
    },
    /** What Slack does when a token is revoked or its app is removed. */
    refuseToken(botToken: string, error: string) {
      const token = tokens.get(botToken);
      if (token) token.refusedWith = error;
    },
    limitNextCalls(count: number, retryAfterSeconds: number) {
      rateLimit = { calls: count, retryAfterSeconds };
    },
    goDown() {
      isDown = true;
    },
    /** For a rule about blocks that is not known here. */
    refuseBlocks(isRefusing = true) {
      isRefusingBlocks = isRefusing;
    },
  };
}

function refuse(error: string) {
  return Response.json({ ok: false, error });
}

function isVisible({ isPrivate, isMember }: DoubleChannel) {
  return !isPrivate || isMember === true;
}

function hasScopesFor({ scopes }: DoubleToken, types: string[]) {
  return (
    (!types.includes("public_channel") || scopes.includes("channels:read")) &&
    (!types.includes("private_channel") || scopes.includes("groups:read"))
  );
}

function toSlackChannel(channel: DoubleChannel) {
  return {
    id: channel.id,
    name: channel.name,
    is_channel: !channel.isPrivate,
    is_group: channel.isPrivate ?? false,
    is_private: channel.isPrivate ?? false,
    is_archived: channel.isArchived ?? false,
    is_member: channel.isMember ?? false,
  };
}

/**
 * The blocks of a message, or null when Slack would refuse them. A message of
 * text alone has none, and an update to one removes those it had.
 */
function readBlocks({ blocks, text }: Record<string, unknown>) {
  if (blocks === undefined && text) return [];
  if (!Array.isArray(blocks)) return null;
  const list = blocks as DoubleBlock[];
  return list.every(isValidBlock) ? list : null;
}

function isValidBlock(block: DoubleBlock) {
  if (block.type === "image") return isDownloadable(String(block.image_url));
  if (block.type === "context") {
    return Array.isArray(block.elements) && block.elements.length > 0;
  }
  if (block.type === "section") {
    const { text } = (block.text ?? {}) as { text?: string };
    const isTextValid =
      text !== undefined && text !== "" && text.length <= 3000;
    return isTextValid && (!block.accessory || isValidButton(block.accessory));
  }
  if (block.type === "actions") {
    return Array.isArray(block.elements) && block.elements.every(isValidButton);
  }
  return true;
}

// Slack does not document what it takes here. The double takes the strictest
// view, so that a message it lets through does not depend on the answer.
function isValidButton(button: unknown) {
  const { url } = button as { url?: string };
  return url !== undefined && new URL(url).hostname.includes(".");
}

// Slack fetches the picture itself, from outside, and reads no WebP.
function isDownloadable(address: string) {
  const { hostname, pathname } = new URL(address);
  return hostname.endsWith(".example.com") && !pathname.endsWith(".webp");
}

async function readParams(request: Request, url: URL) {
  const inAddress = Object.fromEntries(url.searchParams);
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    return { ...inAddress, ...((await request.json()) as object) };
  }
  if (type.includes("form-urlencoded")) {
    const form = new URLSearchParams(await request.text());
    return { ...inAddress, ...Object.fromEntries(form) };
  }
  return inAddress;
}
