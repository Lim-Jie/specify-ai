/**
 * A small Trello for tests: it checks how a request is authorized, answers in
 * Trello's shapes and words, and keeps the cards. Its `fetch` replaces the
 * global one, so nothing in the product can be pointed at it.
 */

export type FakeTrelloCard = {
  id: string;
  shortLink: string;
  url: string;
  name: string;
  desc: string;
  idBoard: string;
  idList: string;
  idLabels: string[];
  closed: boolean;
  dueComplete: boolean;
  attachments: number;
};

type FakeTrelloBoard = {
  id: string;
  name: string;
  url: string;
  closed: boolean;
  /** Whether the member can still open it. */
  isReachable: boolean;
  lists: { id: string; name: string; closed: boolean }[];
  labels: { id: string; name: string; color: string | null }[];
};

const API_ORIGIN = "https://api.trello.com";

// Trello's ids: 24 hexadecimal digits that open with the creation time.
let lastId = 0;
export function createTrelloId() {
  lastId += 1;
  return `${(1_800_000_000 + lastId).toString(16)}${"0".repeat(16)}`;
}

export const FAKE_API_KEY = "0123456789abcdef".repeat(2);
export const FAKE_TOKEN = `ATTA${"fake".repeat(18)}`;
export const FAKE_BEARER_TOKEN = "fake-oauth-access-token";

export function createFakeTrello() {
  const member = {
    id: createTrelloId(),
    fullName: "Specify Bot",
    username: "specifybot",
  };
  const board: FakeTrelloBoard = {
    id: createTrelloId(),
    name: "Website",
    url: "https://trello.com/b/fake0001/website",
    closed: false,
    isReachable: true,
    lists: ["To do", "Doing", "Done", "QA"].map((name) => ({
      id: createTrelloId(),
      name,
      closed: false,
    })),
    labels: [{ id: createTrelloId(), name: "Bug", color: "red" }],
  };

  const fake = {
    member,
    boards: [board],
    cards: [] as FakeTrelloCard[],
    webhooks: [] as { id: string; idModel: string; callbackURL: string }[],
    apiKeys: new Set([FAKE_API_KEY]),
    tokens: new Set([FAKE_TOKEN, FAKE_BEARER_TOKEN]),
    /** Whether Trello could deliver to the address of a webhook. */
    canReachCallback: true,
    /** Answers the next requests as Trello does over its rate limit. */
    isRateLimited: false,
    /** `GET /1/members/me` and so on, without the credentials. */
    requests: [] as string[],
    fetch: async (
      input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> => answer(new Request(input, init)),
    addCard: (idList: string, name = "Card", idBoard = board.id) => {
      const id = createTrelloId();
      const card: FakeTrelloCard = {
        id,
        shortLink: id.slice(0, 8),
        url: `https://trello.com/c/${id.slice(0, 8)}`,
        name,
        desc: "",
        idBoard,
        idList,
        idLabels: [],
        closed: false,
        dueComplete: false,
        attachments: 0,
      };
      fake.cards.push(card);
      return card;
    },
  };

  async function answer(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.origin !== API_ORIGIN) {
      throw new TypeError(`Not a Trello address: ${url.origin}`);
    }
    fake.requests.push(`${request.method} ${url.pathname}`);

    if (url.searchParams.has("key") || url.searchParams.has("token")) {
      throw new TypeError("Credentials do not belong in an address.");
    }
    if (fake.isRateLimited) {
      return Response.json(
        {
          error: "API_TOKEN_LIMIT_EXCEEDED",
          message: "Rate limit exceeded",
        },
        { status: 429 },
      );
    }
    const refusal = refuse(request.headers.get("authorization") ?? "");
    if (refusal) return refusal;

    const [, , resource, id, nested] = url.pathname.split("/");
    if (resource === "members") {
      return nested
        ? Response.json(
            fake.boards.filter((it) => it.isReachable && !it.closed),
          )
        : Response.json(member);
    }
    if (resource === "boards") return answerBoard(url, id, nested);
    if (resource === "cards") return answerCard(request, id, nested);
    if (resource === "webhooks") return answerWebhook(request, id);
    return text(404, `Cannot ${request.method} ${url.pathname}`);
  }

  function refuse(authorization: string) {
    const bearer = /^Bearer (\S+)$/.exec(authorization)?.[1];
    const key = /oauth_consumer_key="(\w+)"/.exec(authorization)?.[1];
    const token = bearer ?? /oauth_token="(\w+)"/.exec(authorization)?.[1];

    if (!bearer && !fake.apiKeys.has(key ?? "")) {
      return text(401, "invalid key");
    }
    if (!fake.tokens.has(token ?? "")) return text(401, "invalid token");
    return null;
  }

  function answerBoard(url: URL, id: string | undefined, nested?: string) {
    const found = fake.boards.find((it) => it.id === id);
    if (!found) return text(404, "The requested resource was not found.");
    if (!found.isReachable) {
      return text(401, "unauthorized permission requested");
    }

    if (nested === "lists") {
      return Response.json(found.lists.filter((list) => !list.closed));
    }
    if (nested === "labels") return Response.json(found.labels);
    if (nested === "cards") {
      const before = url.searchParams.get("before");
      const limit = Number(url.searchParams.get("limit") ?? 1000);
      return Response.json(
        fake.cards
          .filter((card) => card.idBoard === id)
          .filter((card) => !before || card.id < before)
          .sort((a, b) => (a.id < b.id ? 1 : -1))
          .slice(0, limit)
          .map(({ id, idList, closed }) => ({ id, idList, closed })),
      );
    }
    return Response.json(found);
  }

  async function answerCard(
    request: Request,
    id: string | undefined,
    nested?: string,
  ) {
    if (request.method === "POST" && !id) {
      const body = (await request.json()) as Partial<FakeTrelloCard>;
      const owner = fake.boards.find((it) =>
        it.lists.some((list) => list.id === body.idList),
      );
      if (!owner || !body.idList) return text(400, "invalid value for idList");
      const card = fake.addCard(body.idList, body.name, owner.id);
      Object.assign(card, body);
      return Response.json(card);
    }

    const card = fake.cards.find((it) => it.id === id);
    if (!card) return text(404, "The requested resource was not found.");
    const owner = fake.boards.find((it) => it.id === card.idBoard);
    if (!owner?.isReachable) {
      return text(401, "unauthorized card permission requested");
    }

    if (nested === "attachments") {
      const form = await request.formData();
      if (!(form.get("file") instanceof Blob)) {
        return text(400, "Must provide either url or file");
      }
      card.attachments += 1;
      return Response.json({ id: createTrelloId() });
    }
    if (request.method === "PUT") Object.assign(card, await request.json());
    return Response.json(card);
  }

  async function answerWebhook(request: Request, id: string | undefined) {
    if (request.method === "DELETE") {
      const isKnown = fake.webhooks.some((webhook) => webhook.id === id);
      fake.webhooks = fake.webhooks.filter((webhook) => webhook.id !== id);
      return isKnown ? Response.json({ _value: null }) : text(404, "not found");
    }

    const body = (await request.json()) as {
      idModel: string;
      callbackURL: string;
    };
    if (!fake.canReachCallback) {
      return Response.json(
        {
          message: `URL (${body.callbackURL}) did not return 200 status code, got 0`,
          error: "VALIDATOR_ERROR",
        },
        { status: 400 },
      );
    }
    const webhook = { id: createTrelloId(), ...body };
    fake.webhooks.push(webhook);
    return Response.json(webhook);
  }

  return fake;
}

// Trello answers a refusal in plain text.
function text(status: number, body: string) {
  return new Response(body, { status });
}
