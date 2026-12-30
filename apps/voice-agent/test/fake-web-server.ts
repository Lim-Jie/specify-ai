import type {
  ConversationBootstrap,
  LogMessages,
  RecordUsage,
  ReportModels,
} from "@workspace/voice-protocol";
import type { IncomingMessage } from "node:http";
import { createServer } from "node:http";
import {
  LogMessagesSchema,
  RecordUsageSchema,
  ReportModelsSchema,
  UpdateConversationSchema,
} from "@workspace/voice-protocol";

type Conversation = {
  bootstrap: ConversationBootstrap;
  messages: LogMessages["messages"];
  usage: RecordUsage[];
  ended: string[];
};

const ROUTE =
  /^\/api\/internal\/voice\/conversations\/([^/]+)(\/messages|\/usage|\/sign-in)?$/;

/** The dashboard's side of the contract, kept in memory. */
export class FakeWebServer {
  /** What the agent said its machine can run on. */
  readonly reports: ReportModels[] = [];
  readonly #conversations = new Map<string, Conversation>();
  readonly #secret: string;
  readonly #server = createServer((request, response) => {
    void this.#answer(request).then(({ status, body }) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(body && JSON.stringify(body));
    });
  });

  constructor(secret: string) {
    this.#secret = secret;
  }

  listen(port: number) {
    return new Promise<void>((resolve, reject) => {
      this.#server.once("error", reject);
      this.#server.listen(port, resolve);
    });
  }

  close() {
    this.#server.close();
    this.#server.closeAllConnections();
  }

  add(id: string, change: Partial<ConversationBootstrap> = {}) {
    const conversation: Conversation = {
      bootstrap: {
        id,
        project: { id: "p1", name: "Acme Store", siteUrl: "https://acme.test" },
        reviewerName: "Sam Rivera",
        claudeSessionId: null,
        model: "claude-opus-5-5",
        offeredModels: ["claude-opus-5-5"],
        effort: "low",
        // A local dashboard, as `pnpm dev:all` runs it.
        ai: {
          kind: "subscription",
          provider: "anthropic",
          accessToken: null,
          expiresAt: null,
        },
        speech: null,
        history: [],
        allowance: { allowed: true, reason: null },
        recentComments: [],
        ...change,
      },
      messages: [],
      usage: [],
      ended: [],
    };
    this.#conversations.set(id, conversation);
    return conversation;
  }

  async #answer(request: IncomingMessage) {
    const url = request.url ?? "";
    const [, id, part] = ROUTE.exec(url) ?? [];
    const conversation = this.#conversations.get(id ?? "");
    if (request.headers.authorization !== `Bearer ${this.#secret}`) {
      return { status: 401 };
    }
    if (url === "/api/internal/voice/models") {
      this.reports.push(ReportModelsSchema.parse(await readJson(request)));
      return { status: 204 };
    }
    if (!conversation) return { status: 404 };
    if (part === "/sign-in") {
      return { status: 200, body: { ai: conversation.bootstrap.ai } };
    }
    if (request.method === "GET") {
      return { status: 200, body: conversation.bootstrap };
    }
    const body = await readJson(request);
    if (part === "/messages") {
      conversation.messages.push(...LogMessagesSchema.parse(body).messages);
      return { status: 204 };
    }
    if (part === "/usage") {
      conversation.usage.push(RecordUsageSchema.parse(body));
      return {
        status: 200,
        body: { allowance: conversation.bootstrap.allowance },
      };
    }
    const { claudeSessionId, ended } = UpdateConversationSchema.parse(body);
    if (claudeSessionId !== undefined) {
      conversation.bootstrap.claudeSessionId = claudeSessionId;
    }
    if (ended) conversation.ended.push(ended.reason);
    return { status: 204 };
  }
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString());
}
